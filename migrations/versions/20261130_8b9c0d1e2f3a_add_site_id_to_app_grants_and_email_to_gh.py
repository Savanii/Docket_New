"""add site_id to app_grants, email to gh_guest_houses, site_id to gh_hotels

Revision ID: 8b9c0d1e2f3a
Revises: 7a8b9c0d1e2f
Create Date: 2026-11-30 14:40:00.000000
"""
from alembic import op
import sqlalchemy as sa


revision = '8b9c0d1e2f3a'
down_revision = '7a8b9c0d1e2f'
branch_labels = None
depends_on = None


def upgrade():
    conn = op.get_bind()
    conn.execute(sa.text("PRAGMA foreign_keys=OFF"))

    with op.batch_alter_table('app_grants') as batch:
        batch.add_column(sa.Column('site_id', sa.Integer(), nullable=True))
        batch.create_index('ix_app_grants_site_id', ['site_id'])

    with op.batch_alter_table('gh_guest_houses') as batch:
        batch.add_column(sa.Column('email', sa.String(length=150), nullable=True))

    with op.batch_alter_table('gh_hotels') as batch:
        batch.add_column(sa.Column('site_id', sa.Integer(), nullable=True))
        batch.create_index('ix_gh_hotels_site_id', ['site_id'])

    conn.execute(sa.text("PRAGMA foreign_keys=ON"))


def downgrade():
    conn = op.get_bind()
    conn.execute(sa.text("PRAGMA foreign_keys=OFF"))

    with op.batch_alter_table('gh_hotels') as batch:
        batch.drop_index('ix_gh_hotels_site_id')
        batch.drop_column('site_id')

    with op.batch_alter_table('gh_guest_houses') as batch:
        batch.drop_column('email')

    with op.batch_alter_table('app_grants') as batch:
        batch.drop_index('ix_app_grants_site_id')
        batch.drop_column('site_id')

    conn.execute(sa.text("PRAGMA foreign_keys=ON"))
