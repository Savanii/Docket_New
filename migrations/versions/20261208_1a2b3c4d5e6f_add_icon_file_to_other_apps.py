"""add icon_file to other_apps_items

Revision ID: 1a2b3c4d5e6f
Revises: 9c0d1e2f3a4b
Create Date: 2026-12-08 11:25:00.000000
"""
from alembic import op
import sqlalchemy as sa


revision = '1a2b3c4d5e6f'
down_revision = '9c0d1e2f3a4b'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('other_apps_items') as batch:
        batch.add_column(sa.Column('icon_file', sa.String(length=255), nullable=False, server_default=''))


def downgrade():
    with op.batch_alter_table('other_apps_items') as batch:
        batch.drop_column('icon_file')
