# infra

Infraestructura como código de NEURA MIX con AWS SAM (región us-east-1).

Recursos previstos: buckets S3 (audio y frontend), distribución CloudFront, user pool de Cognito, HTTP API de API Gateway con autorizador JWT, funciones Lambda (API y workers), colas SQS con cola de errores, tabla DynamoDB, repositorio ECR, alarmas de CloudWatch, roles IAM de mínimo privilegio y presupuesto de AWS Budgets.

Aún sin plantillas: se agregan en la siguiente etapa.
