#!/usr/bin/env bash
set -euo pipefail

# One-command setup for Oracle Cloud Always-Free VM (Ubuntu apt-get OR Oracle Linux dnf)
# Runs Post Template Creator 24/7 on port 80 (via Caddy) and 8181 (FastAPI)

APP_DIR="${APP_DIR:-$HOME/universal-insta-studio}"
REPO_URL="https://github.com/Mehulnayaka1/universal-insta-studio.git"

echo "=== 1. Installing system packages (Python, Node 22, Git, Caddy) ==="
if command -v apt-get >/dev/null 2>&1; then
  sudo apt-get update -y
  sudo apt-get install -y curl git python3 python3-venv python3-pip libgl1 libglib2.0-0
  if ! command -v node >/dev/null 2>&1 || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 20 ]; then
    curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
    sudo apt-get install -y nodejs
  fi
  if ! command -v caddy >/dev/null 2>&1; then
    sudo apt-get install -y debian-keyring debian-archive-keyring apt-transport-https
    curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
    curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
    sudo apt-get update -y && sudo apt-get install -y caddy
  fi
elif command -v dnf >/dev/null 2>&1; then
  sudo dnf install -y curl git python3 python3-pip mesa-libGL glib2
  if ! command -v node >/dev/null 2>&1 || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 20 ]; then
    curl -fsSL https://rpm.nodesource.com/setup_22.x | sudo bash -
    sudo dnf install -y nodejs
  fi
  if ! command -v caddy >/dev/null 2>&1; then
    sudo dnf install -y 'dnf-command(copr)' || true
    sudo dnf copr enable -y @caddy/caddy || true
    sudo dnf install -y caddy
  fi
fi

echo "=== 2. Cloning / updating repository ==="
if [ -d "$APP_DIR/.git" ]; then
  git -C "$APP_DIR" pull --rebase origin main
else
  git clone "$REPO_URL" "$APP_DIR"
fi

echo "=== 3. Building React + Konva frontend ==="
cd "$APP_DIR/frontend"
npm install --no-audit --no-fund
npm run build

echo "=== 4. Setting up Python venv + RapidOCR + LaMa ONNX ==="
cd "$APP_DIR"
python3 -m venv .venv
.venv/bin/pip install --upgrade pip
.venv/bin/pip install -r requirements.txt

mkdir -p "$APP_DIR/models"
if [ ! -f "$APP_DIR/models/lama.onnx" ]; then
  echo "Downloading LaMa ONNX inpainting model (198 MB)..."
  curl -fsSL -L -o "$APP_DIR/models/lama.onnx" "https://huggingface.co/Carve/LaMa-ONNX/resolve/main/lama.onnx"
fi

echo "=== 5. Creating 24/7 systemd service ==="
sudo tee /etc/systemd/system/post-studio.service >/dev/null <<EOF
[Unit]
Description=Post Template Creator & Graphic Design Studio
After=network.target

[Service]
Type=simple
User=$USER
WorkingDirectory=$APP_DIR
Environment=PORT=8181
ExecStart=$APP_DIR/.venv/bin/python $APP_DIR/studio_server.py
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now post-studio

echo "=== 6. Configuring Caddy reverse proxy on port 80 ==="
sudo tee /etc/caddy/Caddyfile >/dev/null <<'EOF'
:80 {
    reverse_proxy localhost:8181
}
EOF
sudo systemctl enable --now caddy
sudo systemctl restart caddy

echo "=== 7. Opening firewall ports (80, 443, 8181) ==="
if command -v firewall-cmd >/dev/null 2>&1; then
  sudo firewall-cmd --permanent --add-service=http || true
  sudo firewall-cmd --permanent --add-service=https || true
  sudo firewall-cmd --permanent --add-port=8181/tcp || true
  sudo firewall-cmd --reload || true
elif command -v iptables >/dev/null 2>&1; then
  sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT || true
  sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT || true
  sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 8181 -j ACCEPT || true
fi

PUBLIC_IP=$(curl -fsSL https://api.ipify.org || echo "YOUR_VM_PUBLIC_IP")
echo ""
echo "✅ Ready! Open on any phone or PC: http://$PUBLIC_IP"
echo "   (Make sure Oracle Cloud Security List also allows Ingress TCP 80 & 443)"
