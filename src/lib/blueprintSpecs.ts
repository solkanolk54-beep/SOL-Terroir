export interface BlueprintFileSpec {
  id: string;
  path: string;
  titleAr: string;
  layer: 'backend' | 'database' | 'mobile' | 'infra' | 'tests';
  summaryAr: string;
  language: string;
  code: string;
}

export const MONOREPO_BLUEPRINTS: BlueprintFileSpec[] = [
  {
    id: 'schema-postgis',
    path: 'backend/db/schema.sql',
    titleAr: 'مخطط قاعدة البيانات PostgreSQL 16 + PostGIS 3.4',
    layer: 'database',
    summaryAr: 'الجداول الستة الأساسية مع القيود المالية وفهارس GIST المكانية وحماية الخصوصية.',
    language: 'sql',
    code: `-- SOL Terroir Production Schema (PostgreSQL 16 + PostGIS 3.4)
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  full_name VARCHAR(160) NOT NULL,
  phone VARCHAR(20) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL, -- Argon2id / Bcrypt cost >= 12
  role VARCHAR(20) NOT NULL CHECK (role IN ('FARMER','MERCHANT','CONSUMER','DRIVER','ADMIN')),
  daira VARCHAR(80) NOT NULL,
  commune VARCHAR(80) NOT NULL,
  location GEOGRAPHY(Point, 4326) NOT NULL,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_users_location_gist ON users USING GIST (location);

CREATE TABLE business_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  business_name VARCHAR(180) NOT NULL,
  business_type VARCHAR(100) NOT NULL,
  tax_or_farmer_card VARCHAR(64) UNIQUE NOT NULL,
  rating NUMERIC(3,2) NOT NULL DEFAULT 5.00
);

CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  producer_id UUID NOT NULL REFERENCES users(id),
  category VARCHAR(60) NOT NULL,
  name_ar VARCHAR(180) NOT NULL,
  unit VARCHAR(24) NOT NULL,
  price_b2b INTEGER NOT NULL CHECK (price_b2b > 0),
  price_b2c INTEGER NOT NULL CHECK (price_b2c > 0),
  min_order_b2b INTEGER NOT NULL DEFAULT 1,
  available_qty NUMERIC(10,2) NOT NULL CHECK (available_qty >= 0),
  harvest_date DATE NOT NULL,
  is_preorder BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_number VARCHAR(32) UNIQUE NOT NULL,
  buyer_id UUID NOT NULL REFERENCES users(id),
  order_type VARCHAR(8) NOT NULL CHECK (order_type IN ('B2B','B2C')),
  delivery_slot VARCHAR(24) NOT NULL CHECK (delivery_slot IN ('MORNING_06_09','IMMEDIATE')),
  scheduled_date DATE NOT NULL,
  subtotal INTEGER NOT NULL,
  delivery_fee INTEGER NOT NULL,
  platform_commission INTEGER NOT NULL,
  total_amount INTEGER NOT NULL,
  payment_method VARCHAR(32) NOT NULL,
  status VARCHAR(20) NOT NULL CHECK (status IN ('CREATED','CONFIRMED','PICKED_UP','DELIVERED','CANCELLED')),
  delivery_lat DOUBLE PRECISION NOT NULL,
  delivery_lng DOUBLE PRECISION NOT NULL,
  delivery_qr_token VARCHAR(128) UNIQUE NOT NULL,
  delivered_at TIMESTAMPTZ,
  delivered_by_driver_id UUID REFERENCES users(id)
);

CREATE TABLE order_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id),
  producer_id UUID NOT NULL REFERENCES users(id),
  quantity NUMERIC(10,2) NOT NULL CHECK (quantity > 0),
  unit_price INTEGER NOT NULL,
  item_status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
);

CREATE TABLE delivery_runs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  driver_id UUID NOT NULL REFERENCES users(id),
  zone_hub VARCHAR(80) NOT NULL,
  run_date DATE NOT NULL,
  route_geometry GEOGRAPHY(LineString, 4326) NOT NULL,
  status VARCHAR(24) NOT NULL,
  total_driver_earning INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_delivery_runs_geom_gist ON delivery_runs USING GIST (route_geometry);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  action VARCHAR(40) NOT NULL,
  actor_id UUID NOT NULL,
  actor_role VARCHAR(20) NOT NULL,
  target_id VARCHAR(80) NOT NULL,
  ip_address INET NOT NULL,
  details JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    id: 'fastapi-orders',
    path: 'backend/app/modules/orders/router.py',
    titleAr: 'واجهة الطلبات الآمنة وقفل المخزون (FastAPI + SQLAlchemy 2.0)',
    layer: 'backend',
    summaryAr: 'منع البيع على المكشوف عبر SELECT ... FOR UPDATE مع مفتاح Idempotency وعمولة B2B/B2C.',
    language: 'python',
    code: `from fastapi import APIRouter, Depends, Header, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.security import require_roles, verify_idempotency_key
from app.core.audit import write_immutable_audit_log
from app.modules.orders.schemas import CreateOrderRequest, ConfirmQrRequest

router = APIRouter(prefix="/api/v1/orders", tags=["orders"])

@router.post("")
async def create_order(
    payload: CreateOrderRequest,
    request: Request,
    idempotency_key: str = Header(..., alias="Idempotency-Key"),
    current_user=Depends(require_roles("MERCHANT", "CONSUMER", "ADMIN")),
    db: AsyncSession = Depends(get_db),
):
    cached = await verify_idempotency_key(idempotency_key, current_user.id)
    if cached:
        return cached

    async with db.begin():
        product_ids = [item.product_id for item in payload.items]
        stmt = (
            select(Product)
            .where(Product.id.in_(product_ids))
            .with_for_update()  # Row-level lock against overselling
        )
        locked_products = {p.id: p for p in (await db.execute(stmt)).scalars()}

        subtotal = 0
        for item in payload.items:
            product = locked_products.get(item.product_id)
            if not product or product.available_qty < item.quantity:
                raise HTTPException(status_code=409, detail="Insufficient stock")
            if payload.order_type == "B2B" and item.quantity < product.min_order_b2b:
                raise HTTPException(status_code=422, detail="Below B2B minimum quantity")
            unit_price = product.price_b2b if payload.order_type == "B2B" else product.price_b2c
            subtotal += int(unit_price * item.quantity)
            product.available_qty -= item.quantity

        rate = 0.05 if payload.order_type == "B2B" else 0.06
        commission = round(subtotal * rate)
        delivery_fee = calculate_terrain_delivery_fee(payload.distance_km, payload.delivery_slot)
        order = Order(
            buyer_id=current_user.id,
            order_type=payload.order_type,
            subtotal=subtotal,
            platform_commission=commission,
            delivery_fee=delivery_fee,
            total_amount=subtotal + delivery_fee,
            delivery_qr_token=generate_qr_token(),
        )
        db.add(order)
        await write_immutable_audit_log(db, "ORDER_CREATED", current_user, order.id, request.client.host)
        return order

@router.post("/{order_id}/confirm-qr")
async def confirm_delivery_qr(
    order_id: str,
    body: ConfirmQrRequest,
    request: Request,
    current_user=Depends(require_roles("DRIVER", "ADMIN")),
    db: AsyncSession = Depends(get_db),
):
    order = await db.get(Order, order_id, with_for_update=True)
    if not order or order.delivery_qr_token != body.qr_token:
        raise HTTPException(status_code=400, detail="Invalid QR handshake token")
    order.status = "DELIVERED"
    order.delivered_by_driver_id = current_user.id
    await write_immutable_audit_log(db, "QR_CONFIRMED", current_user, order.id, request.client.host)
    await db.commit()
    return {"status": "DELIVERED", "order_number": order.order_number}`,
  },
  {
    id: 'flutter-offline-sync',
    path: 'mobile_flutter/lib/core/offline/sync_queue_service.dart',
    titleAr: 'محرك المزامنة دون اتصال FIFO (Flutter + SQLite)',
    layer: 'mobile',
    summaryAr: 'طابور عمليات محلي في مناطق ضعف الشبكة بميلة مع Idempotency-Key UUIDv4.',
    language: 'dart',
    code: `// mobile_flutter/lib/core/offline/sync_queue_service.dart
import 'dart:convert';
import 'package:sqflite/sqflite.dart';
import 'package:uuid/uuid.dart';

class OfflineSyncQueueService {
  final Database db;
  final ApiClient api;
  final _uuid = const Uuid();

  OfflineSyncQueueService(this.db, this.api);

  Future<void> enqueueMutation({
    required String endpoint,
    required String method,
    required Map<String, dynamic> payload,
  }) async {
    await db.insert('sync_queue', {
      'idempotency_key': _uuid.v4(),
      'endpoint': endpoint,
      'method': method,
      'payload_json': jsonEncode(payload),
      'status': 'PENDING',
      'created_at': DateTime.now().toIso8601String(),
    });
  }

  Future<int> flushQueueFifo() async {
    final rows = await db.query(
      'sync_queue',
      where: 'status = ?',
      whereArgs: ['PENDING'],
      orderBy: 'id ASC',
    );
    var synced = 0;
    for (final row in rows) {
      final key = row['idempotency_key'] as String;
      final ok = await api.sendWithIdempotency(
        endpoint: row['endpoint'] as String,
        method: row['method'] as String,
        body: jsonDecode(row['payload_json'] as String),
        idempotencyKey: key,
      );
      if (!ok) break; // Preserve FIFO ordering on transient disconnect
      await db.update('sync_queue', {'status': 'SYNCED'}, where: 'id = ?', whereArgs: [row['id']]);
      synced++;
    }
    return synced;
  }
}`,
  },
  {
    id: 'docker-infra',
    path: 'infra/docker-compose.prod.yml',
    titleAr: 'بنية التشغيل الإنتاجية + النسخ الاحتياطي المشفر AES-256',
    layer: 'infra',
    summaryAr: 'حاويات FastAPI وPostGIS وRedis وCaddy TLS 1.3 وسكريبت نسخ احتياطي ليلي مشفر.',
    language: 'yaml',
    code: `# infra/docker-compose.prod.yml
services:
  postgis:
    image: postgis/postgis:16-3.4-alpine
    environment:
      POSTGRES_DB: sol_terroir
      POSTGRES_USER: sol_app
      POSTGRES_PASSWORD: \${POSTGRES_PASSWORD}
    volumes:
      - pg_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U sol_app -d sol_terroir"]
      interval: 10s

  redis:
    image: redis:7.2-alpine
    command: redis-server --requirepass \${REDIS_PASSWORD} --appendonly yes

  api:
    build: ../backend
    environment:
      DATABASE_URL: postgresql+asyncpg://sol_app:\${POSTGRES_PASSWORD}@postgis:5432/sol_terroir
      REDIS_URL: redis://:\${REDIS_PASSWORD}@redis:6379/0
      JWT_ALGORITHM: EdDSA
    depends_on: [postgis, redis]

  caddy:
    image: caddy:2.8-alpine
    ports: ["80:80", "443:443"]
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro

# Daily Encrypted Backup Cron (infra/backup_postgis.sh):
# pg_dump -Fc sol_terroir | gpg --batch --yes --cipher-algo AES256 -c -o /backups/sol_$(date +%F).dump.gpg`,
  },
  {
    id: 'pytest-security',
    path: 'backend/tests/test_security_and_concurrency.py',
    titleAr: 'اختبارات Pytest: التزامن، RBAC، وتزوير QR',
    layer: 'tests',
    summaryAr: 'التحقق من منع Overselling أثناء تزامن طلبات المطاعم وحماية نقاط النهاية الحساسة.',
    language: 'python',
    code: `import asyncio
import pytest

@pytest.mark.asyncio
async def test_concurrent_b2b_orders_prevent_overselling(async_client, merchant_tokens, olive_oil_stock_15L):
    # Two restaurants simultaneously request 10L when only 15L remain
    req_a = async_client.post("/api/v1/orders", json={"items": [{"product_id": olive_oil_stock_15L.id, "quantity": 10}]}, headers=merchant_tokens[0])
    req_b = async_client.post("/api/v1/orders", json={"items": [{"product_id": olive_oil_stock_15L.id, "quantity": 10}]}, headers=merchant_tokens[1])
    res_a, res_b = await asyncio.gather(req_a, req_b)
    statuses = sorted([res_a.status_code, res_b.status_code])
    assert statuses == [201, 409]

@pytest.mark.asyncio
async def test_qr_confirmation_rejects_non_driver_role(async_client, merchant_token, active_order):
    resp = await async_client.post(
        f"/api/v1/orders/{active_order.id}/confirm-qr",
        json={"qr_token": active_order.delivery_qr_token},
        headers={"Authorization": f"Bearer {merchant_token}"},
    )
    assert resp.status_code == 403`,
  },
];
