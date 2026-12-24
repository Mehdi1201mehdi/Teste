#!/usr/bin/env bash
# Build de publication, utilisé par Cloudflare Pages et par le workflow GitHub.
set -euo pipefail
node build.mjs brigade-verte-v3
