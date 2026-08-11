# 先安装 docker，所有运维相关内容使用 docker 进行启动
# 启动 postgresql + pgvector 数据库
docker start miaoma-pgvector 2>/dev/null || docker run \
    --name miaoma-pgvector \
    -e POSTGRES_USER=postgres \
    -e POSTGRES_PASSWORD=postgres \
    -e POSTGRES_DB=miaoma_rag \
    -p 5435:5432 \
    -d \
    pgvector/pgvector:pg16
