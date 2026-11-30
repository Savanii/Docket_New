"""add arrangement_approved_by_id and arrangement_approved_at to gh_requests

Revision ID: 7a8b9c0d1e2f
Revises: f6a7b8c9d0e1
Create Date: 2026-11-28 10:10:00.000000
"""
from alembic import op
import sqlalchemy as sa


revision = '7a8b9c0d1e2f'
down_revision = 'f6a7b8c9d0e1'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('gh_requests') as batch:
        batch.add_column(sa.Column('arrangement_approved_by_id', sa.String(length=50), nullable=True))
        batch.add_column(sa.Column('arrangement_approved_at', sa.DateTime(), nullable=True))


def downgrade():
    with op.batch_alter_table('gh_requests') as batch:
        batch.drop_column('arrangement_approved_at')
        batch.drop_column('arrangement_approved_by_id')
