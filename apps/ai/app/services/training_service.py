"""
Training Service — generates synthetic historical ticket data and trains models.

In production, this would pull real historical tickets from the NestJS API / PostgreSQL.
For the MVP, we generate realistic synthetic data covering all categories, priorities,
and assignees so models can be trained immediately.
"""

import logging
import random
from typing import Any

from app.services.model_registry import ModelRegistry

logger = logging.getLogger("itsm-ai")

# Realistic ticket patterns for synthetic data generation
TICKET_PATTERNS = [
    # Email / Exchange
    {
        "category": "Email/Exchange",
        "templates": [
            "Cannot send or receive email on Outlook",
            "Email not working since this morning",
            "Outlook stuck on loading profile",
            "Cannot access shared mailbox",
            "Email attachment failed to send",
            "Exchange calendar sync issues",
            "Outlook crash when opening attachment",
        ],
        "priorities": ["P2 - High", "P3 - Medium", "P1 - Critical"],
        "assignees": ["jen@corp.com", "mike@corp.com", "sarah@corp.com"],
    },
    # Hardware
    {
        "category": "Hardware",
        "templates": [
            "Laptop screen cracked",
            "Keyboard not typing correctly",
            "Monitor flickering",
            "Mouse not responding",
            "Laptop won't boot",
            "Printer paper jam",
            "Docking station not connecting",
        ],
        "priorities": ["P3 - Medium", "P4 - Low", "P2 - High"],
        "assignees": ["mike@corp.com", "steve@corp.com", "jen@corp.com"],
    },
    # Network
    {
        "category": "Network",
        "templates": [
            "WiFi not connecting in conference room",
            "VPN connection timeout",
            "Internet slow on floor 3",
            "DNS resolution failure",
            "Switch port not active",
            "Cannot access file server",
            "Network printer offline",
        ],
        "priorities": ["P1 - Critical", "P2 - High", "P3 - Medium"],
        "assignees": ["steve@corp.com", "alex@corp.com", "mike@corp.com"],
    },
    # Software
    {
        "category": "Software",
        "templates": [
            "Application crashes on startup",
            "Cannot install approved software",
            "Software license expired",
            "Browser compatibility issue",
            "Adobe Acrobat not opening PDF",
            "Zoom audio not working",
            "Slack desktop app not launching",
        ],
        "priorities": ["P3 - Medium", "P4 - Low", "P2 - High"],
        "assignees": ["sarah@corp.com", "jen@corp.com", "alex@corp.com"],
    },
    # Access
    {
        "category": "Access",
        "templates": [
            "Cannot log in to account",
            "Password reset needed",
            "Access denied to shared folder",
            "MFA not working",
            "Account locked out",
            "Permission denied on directory",
            "SSO login error",
        ],
        "priorities": ["P2 - High", "P3 - Medium", "P1 - Critical"],
        "assignees": ["alex@corp.com", "jen@corp.com", "sarah@corp.com"],
    },
]

USERS = [
    "jen@corp.com",
    "mike@corp.com",
    "sarah@corp.com",
    "steve@corp.com",
    "alex@corp.com",
]

TENANTS = ["tenant-1", "tenant-2"]


def generate_training_data(
    samples_per_category: int = 50,
    tenants: list[str] | None = None,
) -> list[dict[str, Any]]:
    """
    Generate synthetic historical ticket data for model training.

    Returns list of dicts: { title, description, category, priority, assignee, tenant_id }
    """
    tenants = tenants or TENANTS
    data = []

    for tenant in tenants:
        for pattern in TICKET_PATTERNS:
            for _ in range(samples_per_category):
                template = random.choice(pattern["templates"])
                # Add variation
                variation = random.choice(
                    [
                        "",
                        " urgently",
                        " please help",
                        " ASAP",
                        " for new hire",
                        " after update",
                    ]
                )
                title = template + variation

                data.append(
                    {
                        "title": title,
                        "description": f"User reports: {template.lower()}. {variation.strip().capitalize() if variation else ''} Please investigate and resolve.",
                        "category": pattern["category"],
                        "priority": random.choice(pattern["priorities"]),
                        "assignee": random.choice(pattern["assignees"]),
                        "tenant_id": tenant,
                    }
                )

    random.shuffle(data)
    logger.info(f"Generated {len(data)} training samples across {len(tenants)} tenants")
    return data


def seed_and_train(
    samples_per_category: int = 50,
    force_retrain: bool = False,
) -> dict[str, Any]:
    """
    Generate training data and train models for all tenants.

    Returns per-tenant training metrics.
    """
    registry = ModelRegistry.get_instance()
    training_data = generate_training_data(samples_per_category)

    results = {}
    for tenant in TENANTS:
        # Check if already trained (skip unless forced)
        model = registry.get_or_train(tenant)
        if model.is_trained and not force_retrain:
            logger.info(f"Tenant {tenant} already trained — skipping")
            results[tenant] = {
                "status": "skipped",
                "model_version": model.model_version,
            }
            continue

        metrics = registry.train_model(tenant, training_data)
        results[tenant] = metrics
        logger.info(f"✅ Tenant {tenant} model trained: {metrics.get('model_version')}")

    return results
