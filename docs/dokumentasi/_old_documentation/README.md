# Inventory v3.0 documentation

> Archived on 2027-01-01. New documents follow rules 6 and 7 in `CLAUDE.md`, not the pattern described here.

One folder per module, one file per feature. Each feature file covers use cases, user guide, frontend, endpoints, and database.
Indonesian copies sit next to the originals and end in `.id.md`. Start from [README.id.md](README.id.md).

## Features

| Module | Feature | User guide |
|---|---|---|
| Purchase Request | [Purchase Request](purchase-request/purchase-request.md) | [Open](purchase-request/purchase-request.md#3-user-guide) |
| Purchasing | [Purchase Order](purchasing/purchase-order.md) | [Open](purchasing/purchase-order.md#3-user-guide) |

Not documented in their own file yet: menu and access, notifications, Vendor, SKU, SKU Assets, Initial Stock, and asset Stock Opname.
The guide for choosing a section is still in [dokumentasi-dan-sop-user.md](dokumentasi-dan-sop-user.md).

## Across modules

| Document | Contents |
|---|---|
| [system-architecture.md](system-architecture.md) | Stack, code structure, rules between modules, permissions |
| [erd.md](../erd.md) | All tables and relations |
| [API endpoint rules](../../plan/inventory-3-0-api-endpoint-rules.md) | Rules that apply to every endpoint |

## Adding a feature

1. Create `<module>/<feature>.md`. Use the module folder name from `api/src/modules/`.
2. Use the same chapters as the existing files: Overview, Use cases, User guide, Frontend, Endpoints, Database,
   Known limitations, Not built yet, and Change history.
3. Keep column details in `erd.md` and link to them.
4. Add the feature to the table above.
5. Create or update the Indonesian copy, `<feature>.id.md`, together with the original.
