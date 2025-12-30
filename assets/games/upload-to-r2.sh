#!/bin/bash
# Upload games to Cloudflare R2
#
# Prerequisites:
# 1. Install AWS CLI: brew install awscli
# 2. Configure R2 credentials:
#    aws configure --profile r2
#    - Access Key ID: (from R2 API Tokens)
#    - Secret Access Key: (from R2 API Tokens)
#    - Region: auto
#    - Output format: json

set -e

# R2 Configuration
R2_ENDPOINT="https://48a72d4402c0e32f638880d598aaab34.r2.cloudflarestorage.com"
R2_BUCKET="games"  # Change this to your bucket name
PROFILE="r2"

# Games to upload (working games with inline JS/CSS)
GAMES=(
  "tile-merge"
  "brick-break"
  "line-runner"
  "bounce-arena"
)

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "🚀 Uploading games to Cloudflare R2..."
echo "   Endpoint: $R2_ENDPOINT"
echo "   Bucket: $R2_BUCKET"
echo ""

for game in "${GAMES[@]}"; do
  game_dir="$SCRIPT_DIR/$game"

  # Handle bounce-arena special case (public subfolder)
  if [ "$game" = "bounce-arena" ]; then
    game_dir="$SCRIPT_DIR/$game/public"
  fi

  if [ -f "$game_dir/index.html" ]; then
    echo "📦 Uploading $game..."

    # Upload index.html
    aws s3 cp "$game_dir/index.html" \
      "s3://$R2_BUCKET/games/$game/index.html" \
      --endpoint-url "$R2_ENDPOINT" \
      --profile "$PROFILE" \
      --content-type "text/html" \
      --cache-control "public, max-age=3600"

    echo "   ✅ $game uploaded"
  else
    echo "   ⚠️  $game/index.html not found, skipping"
  fi
done

echo ""
echo "✅ Upload complete!"
echo ""
echo "Games are available at:"
echo "   https://pub-057249febbef467baaf634c447e3ca06.r2.dev/games/{gameId}/index.html"
echo ""
echo "Don't forget to update CDN_GAMES in app/src/games/cdn.ts!"
