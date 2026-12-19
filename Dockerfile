FROM python:3.13-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 BIND=0.0.0.0
RUN pip install --no-cache-dir boto3==1.45.5
COPY app.py guard.py demo.py dashboard.html ./
USER 10001:10001
EXPOSE 8080
CMD ["python", "app.py"]
