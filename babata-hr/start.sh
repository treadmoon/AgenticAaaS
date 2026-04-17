#!/bin/bash

# BabataHR 一键启动脚本
# 同时启动前端和后端服务

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 项目根目录
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$PROJECT_ROOT"
FRONTEND_DIR="$PROJECT_ROOT/frontend"

# 端口配置
BACKEND_PORT=3069
FRONTEND_PORT=5173

# 日志文件
BACKEND_LOG="$PROJECT_ROOT/logs/backend.log"
FRONTEND_LOG="$PROJECT_ROOT/logs/frontend.log"

# 创建日志目录
mkdir -p "$PROJECT_ROOT/logs"

# 清理函数
cleanup() {
    echo -e "\n${YELLOW}正在停止服务...${NC}"
    if [ ! -z "$BACKEND_PID" ]; then
        kill $BACKEND_PID 2>/dev/null || true
    fi
    if [ ! -z "$FRONTEND_PID" ]; then
        kill $FRONTEND_PID 2>/dev/null || true
    fi
    echo -e "${GREEN}服务已停止${NC}"
}

# Ctrl+C 时清理
trap cleanup SIGINT SIGTERM

# 检查端口是否被占用
check_port() {
    local port=$1
    if lsof -i:$port > /dev/null 2>&1; then
        return 1
    fi
    return 0
}

# 等待端口就绪
wait_for_port() {
    local port=$1
    local name=$2
    local max_attempts=30
    local attempt=0

    echo -n "等待 $name 启动..."
    while ! lsof -i:$port > /dev/null 2>&1; do
        sleep 1
        attempt=$((attempt + 1))
        if [ $attempt -ge $max_attempts ]; then
            echo -e "${RED}失败${NC}"
            return 1
        fi
        echo -n "."
    done
    echo -e "${GREEN}OK${NC}"
    return 0
}

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}  BabataHR 启动脚本${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# 检查前端目录
if [ ! -d "$FRONTEND_DIR" ]; then
    echo -e "${RED}错误: 前端目录不存在 ($FRONTEND_DIR)${NC}"
    exit 1
fi

# 检查后端依赖
if [ ! -d "$BACKEND_DIR/node_modules" ]; then
    echo -e "${YELLOW}正在安装后端依赖...${NC}"
    cd "$BACKEND_DIR"
    pnpm install
fi

# 检查前端依赖
if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
    echo -e "${YELLOW}正在安装前端依赖...${NC}"
    cd "$FRONTEND_DIR"
    pnpm install
fi

# 检查环境变量
if [ ! -f "$BACKEND_DIR/.env" ]; then
    echo -e "${YELLOW}警告: .env 文件不存在，复制示例配置...${NC}"
    cp "$BACKEND_DIR/.env.example" "$BACKEND_DIR/.env"
fi

# 检查 OPENAI_API_KEY
if ! grep -q "OPENAI_API_KEY" "$BACKEND_DIR/.env" 2>/dev/null; then
    echo -e "${YELLOW}提示: 建议在 .env 文件中设置 OPENAI_API_KEY 以启用 AI 功能${NC}"
fi

echo ""
echo -e "${GREEN}开始启动服务...${NC}"
echo ""

# 启动后端
echo -e "${BLUE}[1/2] 启动后端服务 (端口 $BACKEND_PORT)...${NC}"
cd "$BACKEND_DIR"
pnpm dev > "$BACKEND_LOG" 2>&1 &
BACKEND_PID=$!
echo "后端 PID: $BACKEND_PID"

# 等待后端启动
if ! wait_for_port $BACKEND_PORT "后端"; then
    echo -e "${RED}后端启动失败，请查看日志: $BACKEND_LOG${NC}"
    exit 1
fi

# 启动前端
echo ""
echo -e "${BLUE}[2/2] 启动前端服务 (端口 $FRONTEND_PORT)...${NC}"
cd "$FRONTEND_DIR"
pnpm dev > "$FRONTEND_LOG" 2>&1 &
FRONTEND_PID=$!
echo "前端 PID: $FRONTEND_PID"

# 等待前端启动
if ! wait_for_port $FRONTEND_PORT "前端"; then
    echo -e "${RED}前端启动失败，请查看日志: $FRONTEND_LOG${NC}"
    exit 1
fi

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  所有服务启动成功！${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "  后端 API:  ${BLUE}http://localhost:$BACKEND_PORT${NC}"
echo -e "  前端界面:  ${BLUE}http://localhost:$FRONTEND_PORT${NC}"
echo -e "  API 文档:  ${BLUE}http://localhost:$BACKEND_PORT/docs${NC}"
echo ""
echo -e "日志文件:"
echo -e "  后端: $BACKEND_LOG"
echo -e "  前端: $FRONTEND_LOG"
echo ""
echo -e "按 ${YELLOW}Ctrl+C${NC} 停止服务"
echo ""

# 保持脚本运行
wait
