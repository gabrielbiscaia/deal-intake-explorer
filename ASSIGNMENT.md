# Full-Stack Take-Home Assignment: Deal Intake & Explorer

## Overview

This take-home assignment is designed to evaluate your ability to build a **practical, end-to-end full-stack application** using **Python, SQL, and React**.

The problem space intentionally mirrors real-world workflows we deal with: messy data ingestion, normalization, API design, and building a clean, usable frontend on top of it.

This is **not** about building a perfect or exhaustive system. We care most about:

* Clear thinking and judgment
* Clean, readable code
* Sensible tradeoffs
* Your ability to get from vague requirements → working product

You are welcome to use AI tools, libraries, and code generation. You should understand and be able to explain everything you submit.

---

## Time Expectations

* Designed for **~5–7 hours of focused work**
* You may take up to **48 hours elapsed time** to complete it
* Please do not exceed this scope — prioritization matters to us

---

## Tech Stack (Recommended)

You’re free to choose alternatives, but the following is preferred:

* **Backend**: Python (FastAPI or Flask)
* **Database**: PostgreSQL
* **Frontend**: React with **TypeScript**
  *(Our production frontend is written in TypeScript. We’re not expecting advanced type gymnastics — pragmatic, clear typing is more than enough.)*
* **Local setup**: Docker *or* simple local instructions

---

## The Problem

Build a small web application that allows a user to:

1. Import raw, messy commercial real estate deal data
2. Normalize and store that data in a relational database
3. Browse and filter deals in a modern UI
4. View a lightweight market summary derived from the data

---

## Backend Requirements

### Data Model

Create relational tables for (at minimum):

* `deals`
* `tenants`
* `properties` (or buildings)

A **deal** should include fields such as:

* tenant name
* address (street, city, state, zip)
* size (square feet)
* rent (normalized to $/SF)
* lease type
* lease start date
* lease term (months)
* data source
* timestamps

### Normalization (Important)

The raw input data is intentionally inconsistent and should be treated as untrusted.

Examples of messy inputs:

* Rent: `"34"`, `"$34/SF"`, `"45000/mo"`
* Size: `"10,000"`, `10000`
* Lease type: `"nnn"`, `"triple net"`, `"Gross"`

Canonical outputs:

* `size_sqft`: integer
* `rent_psf`: numeric
* `lease_type`: one of `NNN | GROSS | MODIFIED | UNKNOWN`

How you approach normalization and validation is a **key evaluation signal**.

---

### API Endpoints

#### `POST /deals/import`

* Accepts an array of raw deal objects (JSON)
* Validates and normalizes each record
* Stores valid deals
* Deduplicates using a reasonable strategy (e.g. tenant + address + start date)
* Returns:

  * number of records imported
  * number skipped
  * row-level errors (with indices or identifiers)

#### `GET /deals`

Supports:

* Filtering by city/state
* Min/max sqft
* Min/max rent_psf
* Lease type
* Free-text search (tenant + address)
* Pagination
* Sorting (rent, size, or created date)

#### `GET /analytics/market-summary`

For a given city/state (and optional sqft range), return a simple summary:

* Deal count
* Average or median rent_psf
* Breakdown of deals by lease type

Keep this endpoint lightweight — advanced analytics are not required.

---

### Backend Quality Expectations

* Clean, readable API design
* Simple, intentional schema design
* Reasonable handling of edge cases
* **Tests are optional but encouraged** (one or two focused tests is enough)

---

## Frontend Requirements

Build a React application with the following screens:

### 1. Import Page

* Paste or upload raw JSON deal data
* Trigger the `/deals/import` endpoint
* Display:

  * Imported vs skipped counts
  * Any row-level errors returned by the API

### 2. Deals Explorer

* Table view displaying deals with columns such as:

  * Tenant
  * Address / City / State
  * Size (sqft)
  * Rent ($/SF)
  * Lease type
  * Start date
  * Source

Filters:

* City / State
* Sqft min / max
* Rent min / max
* Lease type
* Free-text search

Additional notes:

* Pagination and sorting should be supported
* Clicking a row may open a detail view (modal, drawer, or page) — optional
* Syncing filters to URL query params is **nice-to-have**, not required

### 3. Market Summary Page

* Select a city/state
* Display summary stats from `/analytics/market-summary`
* Charts are optional — clean stat cards or simple layout is sufficient

---

## UX Expectations

* Clear loading and error states
* Reasonable component organization
* Avoid single massive component files

---

## Provided Data

You will be provided with a file named **`raw_deals.json`** containing ~40–80 intentionally messy deal records.

The data includes:

* Inconsistent formatting (strings vs numbers, commas, units)
* Multiple rent formats (e.g. $/SF, monthly rent, plain numbers)
* Inconsistent lease type naming
* Missing or malformed fields
* Duplicate deals from different sources

The goal is **not** to successfully ingest every row. Thoughtful normalization, validation, deduplication, and clear error reporting matter more than perfect ingestion.

---

## Deliverables

Please submit a **public GitHub repository** containing:

* Backend source code
* Frontend source code
* `docker-compose.yml` **or** clear local setup instructions
* A `README.md` that includes:

  * Setup instructions
  * Brief architecture overview
  * Key tradeoffs you made
  * A short **“What I’d do next”** section

We should be able to run the project locally with a small number of steps.

---

## Constraints & Rules

* You may use AI tools and libraries
* Do not submit a previously built project that already solves this exact problem
* Focus on correctness, clarity, and maintainability over feature completeness

---

## Optional Stretch Ideas (Completely Optional)

These will **not** be penalized if omitted:

* Simple API authentication (e.g. static API key)
* Background job for imports
* Basic anomaly flags on deals
* Light caching on analytics

---

## How We Evaluate This

We are not scoring based on how much you build. We’re looking for:

* Thoughtful problem decomposition
* Clean, understandable code
* Sensible defaults and assumptions
* Clear communication in your README

Strong partial solutions with good judgment will score better than sprawling, unfinished ones.

---

If anything is unclear, make reasonable assumptions and document them. That decision-making process is part of what we’re evaluating.

Good luck — we’re excited to see how you approach this.
