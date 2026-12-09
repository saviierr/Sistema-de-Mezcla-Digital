# NEURA MIX – Definición de requisitos y arquitectura cloud

8 de diciembre de 2026

## 1. Datos generales

| Campo                  | Detalle                                                                                                                   |
|------------------------|---------------------------------------------------------------------------------------------------------------------------|
| Asignatura             | Programación en la Nube                                                                                                   |
| Actividad              | Gestión del Trabajo Autónomo S6: Trabajo Autónomo                                                                         |
| Tema                   | Definición de requisitos y arquitectura cloud del proyecto integrador                                                     |
| Proyecto               | NEURA MIX: sistema web en la nube para el análisis, la recomendación y la mezcla musical explicable                       |
| Integrantes            | Savier Torres Soto (líder), Anderson Calva, Lander González                                                               |
| Asignaturas integradas | Programación en la Nube; Interacción Humano-Computador; Diseño de Pruebas, Control de Calidad y Mantenimiento de Software |

### 1.1. Descripción del proyecto

NEURA MIX es un sistema web que analiza una biblioteca musical, recomienda la siguiente canción compatible, genera la transición entre ambas y explica cada decisión. El usuario puede aceptar la recomendación o elegir otra canción.

El procesamiento de audio, el almacenamiento y la API se ejecutan en la nube; la reproducción y la visualización se realizan en el navegador. Se trabaja con música libre de derechos o con licencia Creative Commons.

### 1.2. Proveedor de nube seleccionado

Se selecciona **Amazon Web Services (AWS)** con un enfoque sin servidores (*serverless*). Los motivos son tres:

- El análisis de audio ocurre solo cuando se carga una canción; con funciones bajo demanda no se paga por servidores inactivos.

- AWS ofrece en un mismo proveedor todos los servicios que requiere la arquitectura: almacenamiento de objetos, colas, funciones, base de datos, autenticación y monitoreo.

- Su documentación oficial es amplia y existen SDK oficiales para Python y JavaScript, los lenguajes del proyecto.

## 2. Requisitos funcionales

Los requisitos se ordenan según el flujo principal: cargar, analizar, recomendar, mezclar y evaluar. La prioridad **Alta** corresponde a la primera versión funcional (historias HU-01 a HU-07 del Product Backlog).

| ID    | Requisito                        | Descripción                                                                                                                                                                                   | Prioridad |
|-------|----------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------|
| RF-01 | Autenticación                    | El sistema permitirá registrarse, iniciar y cerrar sesión. Cada usuario accede solo a su biblioteca.                                                                                          | Alta      |
| RF-02 | Carga de canciones               | El usuario podrá cargar archivos MP3 o WAV. Un formato no admitido mostrará un mensaje de error.                                                                                              | Alta      |
| RF-03 | Biblioteca musical               | El sistema listará las canciones del usuario con su estado de análisis (pendiente, en proceso, completado, con error).                                                                        | Alta      |
| RF-04 | Análisis rítmico y tonal         | El sistema detectará pulsos, BPM y tonalidad, expresada también en notación Camelot.                                                                                                          | Alta      |
| RF-05 | Análisis de energía y estructura | El sistema calculará un valor de energía y dividirá la canción en segmentos con tiempo de inicio y fin.                                                                                       | Alta      |
| RF-06 | Ficha de la canción              | El usuario podrá consultar BPM, tonalidad, energía, estructura y forma de onda de cada canción.                                                                                               | Alta      |
| RF-07 | Recomendación explicada          | A partir de la canción actual, el sistema mostrará una lista ordenada de candidatas con los criterios de cada una: diferencia de BPM, relación tonal, cambio de energía y similitud de audio. | Alta      |
| RF-08 | Control manual                   | El usuario podrá elegir una canción distinta a la recomendada; la elegida reemplaza a la recomendada en la siguiente transición.                                                              | Alta      |
| RF-09 | Generación de la transición      | El sistema generará una transición entre dos canciones con tempo sincronizado, pulsos alineados y puntos de entrada y salida en límites de frase.                                             | Alta      |
| RF-10 | Reproducción y previsualización  | El panel reproducirá la transición en dos platos con su forma de onda.                                                                                                                        | Alta      |
| RF-11 | Registro de decisiones           | El sistema guardará cada recomendación, su explicación y si el usuario la aceptó o la cambió.                                                                                                 | Media     |
| RF-12 | Variante con similitud de audio  | El usuario podrá activar o desactivar la similitud por IA para comparar las recomendaciones.                                                                                                  | Media     |
| RF-13 | Prueba a ciegas                  | El evaluador podrá presentar transiciones de ambas variantes sin identificarlas y registrar la preferencia de cada oyente.                                                                    | Media     |

## 3. Requisitos no funcionales

Los requisitos se agrupan según las características del modelo de calidad ISO/IEC 25010, que también servirá de base para el plan de pruebas. Los valores marcados como *meta* son objetivos de diseño que se confirmarán con las primeras mediciones.

| ID     | Característica          | Requisito                                                                                                                            | Forma de verificación                                   |
|--------|-------------------------|--------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------|
| RNF-01 | Adecuación funcional    | El error de BPM será menor al 2 % frente a valores de referencia.                                                                    | Conjunto de canciones con BPM etiquetado                |
| RNF-02 | Adecuación funcional    | La tonalidad detectada será la correcta o una adyacente en la rueda Camelot.                                                         | Conjunto de canciones con tonalidad etiquetada          |
| RNF-03 | Eficiencia de desempeño | La API responderá consultas de biblioteca y recomendación en menos de 2 s (meta).                                                    | Pruebas de carga sobre la API                           |
| RNF-04 | Eficiencia de desempeño | El análisis se ejecutará en segundo plano; la interfaz no se bloquea mientras una canción se procesa.                                | Prueba funcional de carga de varias canciones           |
| RNF-05 | Usabilidad              | Una persona sin experiencia de DJ podrá explicar por qué se recomendó una canción tras leer la ficha.                                | Pruebas de usabilidad con usuarios                      |
| RNF-06 | Usabilidad              | El panel funcionará en las versiones actuales de Chrome, Edge y Firefox de escritorio.                                               | Pruebas de compatibilidad                               |
| RNF-07 | Seguridad               | Todo el tráfico usará HTTPS; el almacén de audio será privado y solo se accederá mediante URL firmadas de corta duración.            | Revisión de configuración y pruebas de acceso           |
| RNF-08 | Seguridad               | Toda petición a la API exigirá un token válido; cada servicio tendrá solo los permisos que necesita (mínimo privilegio).             | Pruebas de acceso sin token y revisión de políticas IAM |
| RNF-09 | Fiabilidad              | Si el análisis de una canción falla, se reintentará y, si vuelve a fallar, se apartará en una cola de errores sin detener las demás. | Prueba con archivos dañados                             |
| RNF-10 | Escalabilidad           | El procesamiento escalará según la cantidad de canciones en cola, sin cambios en el código.                                          | Prueba de carga con varias canciones simultáneas        |
| RNF-11 | Mantenibilidad          | La infraestructura se definirá como código y cada cambio pasará por pruebas automáticas antes del despliegue.                        | Revisión del repositorio y del pipeline                 |
| RNF-12 | Observabilidad          | Cada servicio registrará logs y métricas de duración y errores en un panel central.                                                  | Revisión del panel de monitoreo                         |
| RNF-13 | Costo                   | El despliegue académico se mantendrá dentro del presupuesto disponible, con alertas de gasto configuradas.                           | Alertas de presupuesto                                  |
| RNF-14 | Cumplimiento            | Solo se usará música libre de derechos o con licencia Creative Commons.                                                              | Registro de la licencia de cada canción                 |

## 4. Diagrama de arquitectura

La arquitectura separa tres capas: el panel web en el navegador, una API ligera que coordina y dos workers que hacen el procesamiento pesado en segundo plano. El audio nunca pasa por la API: se sube y descarga directamente con S3.

![Arquitectura cloud de NEURA MIX en AWS](diagramas/NEURA_MIX_arquitectura_AWS.png)

Arquitectura cloud de NEURA MIX en AWS · 8 pasos del flujo principal

### 4.1. Flujo principal

1.  **Carga de la aplicación:** el navegador descarga el panel desde CloudFront.

2.  **Inicio de sesión:** Cognito valida al usuario y entrega un token JWT.

3.  **Peticiones a la API:** el panel llama a API Gateway con el token; si es válido, se ejecuta la función Lambda de la API, que lee y escribe en DynamoDB.

4.  **Carga del audio:** la API entrega una URL firmada y el navegador sube el archivo directamente a S3.

5.  **Evento de carga:** S3 publica un mensaje en la cola de análisis de SQS.

6.  **Análisis:** el worker de análisis obtiene pulsos, BPM, tonalidad, energía, segmentos y el embedding de IA, y guarda la ficha en DynamoDB. El panel consulta el estado hasta verlo completado.

7.  **Solicitud de transición:** al pedir la recomendación, la API ordena las candidatas con su explicación. Cuando el usuario confirma una, la API envía el trabajo a la cola de mezcla.

8.  **Mezcla:** el worker de mezcla genera la transición, la guarda en S3 y actualiza su estado; el panel la descarga con una URL firmada y la reproduce con la Web Audio API.

### 4.2. Componentes

| Capa          | Componente                         | Responsabilidad                                                                 |
|---------------|------------------------------------|---------------------------------------------------------------------------------|
| Presentación  | Panel web (React + Web Audio API)  | Biblioteca, ficha, recomendaciones explicadas, dos platos y control manual.     |
| Acceso        | CloudFront, Cognito, API Gateway   | Publicar el panel, autenticar usuarios y exponer la API protegida.              |
| Lógica        | Lambda de la API                   | Biblioteca, URL firmadas, recomendación con IA, registro de decisiones y votos. |
| Procesamiento | Workers de análisis y de mezcla    | Tareas pesadas de audio e IA, ejecutadas de forma asíncrona desde SQS.          |
| Datos         | S3, DynamoDB                       | Archivos de audio; fichas, embeddings, decisiones y votos.                      |
| Operación     | ECR, CloudWatch, IAM, SAM, Budgets | Imágenes, monitoreo, permisos, despliegue y control de costos.                  |

El diagrama también se entrega en formato Draw.io con los iconos oficiales de AWS.

## 5. Servicios cloud previstos

Todos los servicios son administrados y se cobran por uso, lo que se ajusta a un proyecto académico con carga baja e irregular. La región prevista es us-east-1 (Norte de Virginia), por tener disponibles todos los servicios elegidos.

| Servicio                                                                                                                              | Finalidad en NEURA MIX                                                                                                                                                              | Justificación de la selección                                                                                                                                   |
|---------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------|
| [Amazon S3](https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html)                                      | Almacenar los audios originales, las transiciones generadas y los archivos del frontend.                                                                                            | Almacenamiento de objetos duradero y económico. Permite subir y descargar con URL firmadas y emitir un evento al recibir un archivo, lo que inicia el análisis. |
| [Amazon CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html) | Publicar la aplicación web por HTTPS.                                                                                                                                               | Red de distribución con certificado incluido; el bucket queda privado y solo CloudFront puede leerlo.                                                           |
| [Amazon Cognito](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools.html)                                   | Registro e inicio de sesión de usuarios.                                                                                                                                            | Directorio de usuarios administrado que emite tokens JWT; evita programar y proteger contraseñas.                                                               |
| [Amazon API Gateway (HTTP API)](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html)            | Exponer la API REST del sistema.                                                                                                                                                    | Valida el token de Cognito antes de invocar el backend (autorizador JWT) y escala sin configuración.                                                            |
| [AWS Lambda](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html) (funciones ZIP)                                 | Lógica de la API: biblioteca, URL firmadas, recomendación, registro de decisiones y votos.                                                                                          | Código Python que se ejecuta solo cuando hay peticiones; no hay servidores que mantener.                                                                        |
| [AWS Lambda con imagen de contenedor](https://docs.aws.amazon.com/lambda/latest/dg/python-image.html)                                 | Workers de análisis de audio y de generación de transiciones.                                                                                                                       | Las librerías de audio y el modelo de IA son pesados. Una imagen de contenedor admite hasta 10 GB y la función hasta 10 240 MB de memoria.                      |
| [Amazon SQS](https://docs.aws.amazon.com/lambda/latest/dg/with-sqs.html)                                                              | Colas de trabajos de análisis y de mezcla, con [cola de mensajes fallidos](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html). | Desacopla la carga de archivos del procesamiento: absorbe picos, permite reintentos y aísla los archivos que fallan (RNF-09 y RNF-10).                          |
| [Amazon DynamoDB](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Introduction.html)                                 | Guardar canciones, resultados del análisis, embeddings, decisiones y votos de la prueba a ciegas.                                                                                   | Base NoSQL sin servidor y de baja latencia. Los datos son fichas por canción consultadas por usuario, un acceso simple que no requiere una base relacional.     |
| [Amazon ECR](https://docs.aws.amazon.com/AmazonECR/latest/userguide/what-is-ecr.html)                                                 | Guardar las imágenes de contenedor de los workers.                                                                                                                                  | Registro privado integrado con Lambda.                                                                                                                          |
| [Amazon CloudWatch](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/WhatIsCloudWatch.html)                             | Logs, métricas y alarmas de todos los servicios.                                                                                                                                    | Recoge automáticamente los registros de Lambda y API Gateway; sirve como evidencia para las pruebas de rendimiento (RNF-12).                                    |
| [AWS IAM](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html)                                                       | Roles y políticas de cada servicio.                                                                                                                                                 | Permite aplicar mínimo privilegio: cada función accede solo a su bucket, cola o tabla (RNF-08).                                                                 |
| [AWS SAM](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/what-is-sam.html)                            | Definir toda la infraestructura como código y desplegarla.                                                                                                                          | Plantillas versionadas en el repositorio; el entorno se puede recrear y probar igual en cada despliegue (RNF-11).                                               |
| [AWS Budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html)                               | Alertas de gasto.                                                                                                                                                                   | Avisa por correo antes de superar el presupuesto académico (RNF-13).                                                                                            |

### 5.1. Alternativas descartadas

- **Amazon EC2 o ECS para los workers:** requieren mantener instancias o contenedores encendidos. Con pocas canciones al día, Lambda es más simple y barato. Si un análisis superara los límites de Lambda, el mismo contenedor podría ejecutarse en AWS Fargate.

- **Amazon RDS:** una base relacional encendida permanentemente no aporta ventajas para fichas por canción.

- **Base de datos vectorial:** con una biblioteca de cientos de canciones, la similitud se calcula en memoria dentro de la función de recomendación. Se reconsideraría solo con bibliotecas mucho mayores.

## 6. SDK y mecanismos de integración

### 6.1. SDK y librerías

| SDK o librería                                                                                                                                        | Lenguaje               | Componente         | Uso en NEURA MIX                                                                                                                      |
|-------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------|--------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| [AWS SDK for Python (Boto3)](https://docs.aws.amazon.com/boto3/latest/)                                                                               | Python                 | Funciones Lambda   | Generar URL firmadas de S3, leer y escribir en DynamoDB, enviar mensajes a SQS.                                                       |
| [AWS Amplify (librería Auth)](https://docs.aws.amazon.com/prescriptive-guidance/latest/patterns/authenticate-react-app-users-cognito-amplify-ui.html) | JavaScript             | Frontend           | Registro, inicio de sesión y renovación del token con Cognito. Solo se usa la librería cliente; la infraestructura se define con SAM. |
| [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/what-is-sam.html)                                        | YAML / CLI             | Infraestructura    | Construir, probar localmente y desplegar las funciones, colas, tabla y API.                                                           |
| [librosa](https://librosa.org/doc/main/generated/librosa.beat.beat_track.html)                                                                        | Python                 | Worker de análisis | Detección de pulsos y BPM, energía (RMS) y segmentación básica.                                                                       |
| [Essentia](https://essentia.upf.edu/reference/std_KeyExtractor.html)                                                                                  | Python                 | Worker de análisis | Estimación de la tonalidad, convertida luego a notación Camelot.                                                                      |
| [PyTorch](https://docs.pytorch.org/docs/2.12/hub.html)                                                                                                | Python                 | Worker de análisis | Ejecutar el modelo preentrenado que genera los embeddings de audio (ver sección 7).                                                   |
| [pyrubberband](https://pyrubberband.readthedocs.io/en/latest/generated/pyrubberband.pyrb.time_stretch.html) (Rubber Band)                             | Python                 | Worker de mezcla   | Estirar el tempo sin cambiar el tono para sincronizar las dos canciones.                                                              |
| [React](https://react.dev/)                                                                                                                           | JavaScript             | Frontend           | Construcción del panel: biblioteca, ficha, recomendaciones y platos.                                                                  |
| [Web Audio API](https://developer.mozilla.org/Web/API/Web_Audio_API)                                                                                  | JavaScript (navegador) | Frontend           | Reproducir la transición, controlar volumen y dibujar la forma de onda.                                                               |

### 6.2. Mecanismos de integración

| Mecanismo                                                                                                                              | Entre                           | Cómo funciona                                                                                                                                                   |
|----------------------------------------------------------------------------------------------------------------------------------------|---------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------|
| API REST sobre HTTPS con JSON                                                                                                          | Frontend → API Gateway → Lambda | Endpoints como POST /songs/upload-url, GET /songs, GET /songs/{id}, GET /recommendations?from={id}, POST /transitions, POST /decisions, POST /votes.            |
| Token JWT de Cognito                                                                                                                   | Frontend → API Gateway          | El frontend envía el token en la cabecera Authorization; el autorizador JWT de API Gateway lo valida antes de ejecutar la función.                              |
| URL firmadas de S3                                                                                                                     | Frontend ↔ S3                   | El audio se sube y se descarga directamente entre el navegador y S3, sin pasar por la API. Evita el límite de tamaño de las peticiones y reduce costos.         |
| Notificación de eventos de S3                                                                                                          | S3 → SQS                        | Al terminar la carga de un audio, S3 publica un mensaje en la cola de análisis.                                                                                 |
| Mapeo de origen de eventos                                                                                                             | SQS → Lambda                    | Lambda lee los mensajes de la cola, procesa la canción y reintenta si falla; tras varios fallos el mensaje pasa a la cola de errores.                           |
| Consulta de estado (*polling*)                                                                                                         | Frontend → API                  | El frontend consulta cada pocos segundos el estado del análisis o de la transición hasta que está completado. Se eligió por su simplicidad frente a WebSockets. |
| Roles IAM                                                                                                                              | Lambda → S3, SQS, DynamoDB      | Cada función obtiene permisos por su rol, sin claves guardadas en el código.                                                                                    |
| CI/CD con GitHub Actions y [OIDC](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws) | GitHub → AWS                    | En cada cambio en la rama principal se ejecutan las pruebas y, si pasan, sam deploy. La conexión usa credenciales temporales por OIDC.                          |

## 7. Caso de uso de inteligencia artificial

**Recomendación explicada de la siguiente canción mediante similitud de audio con aprendizaje profundo.**

### 7.1. Propósito

Las reglas musicales (BPM cercano, tonalidad compatible y energía) indican si dos canciones *pueden* mezclarse, pero no si *suenan bien juntas*: dos temas con el mismo BPM y tonalidad pueden tener timbres o ambientes muy distintos. La IA aporta esa similitud sonora, difícil de describir con reglas, y la combina con ellas para ordenar las candidatas.

### 7.2. Funcionamiento

1.  **Extracción del embedding (al cargar la canción).** El worker de análisis divide el audio en fragmentos y los procesa con un modelo preentrenado de clasificación de audio en PyTorch, por ejemplo [PANNs](https://arxiv.org/abs/1912.10211v5), entrenado con AudioSet. Se toma la capa previa a la clasificación de cada fragmento y se promedia en un solo vector, el *embedding* de la canción, que se guarda en DynamoDB. No se entrena un modelo propio; la elección final del modelo se confirmará en las primeras pruebas.

2.  **Filtrado por reglas (al pedir una recomendación).** La función de recomendación descarta las canciones con BPM muy distinto o tonalidad no compatible en la rueda Camelot.

3.  **Puntuación combinada.** Cada candidata recibe una puntuación que suma, con pesos configurables, la compatibilidad de BPM, la compatibilidad tonal, el cambio de energía y la similitud de coseno entre embeddings.

4.  **Explicación.** La respuesta incluye el aporte de cada criterio en lenguaje simple, por ejemplo: «BPM 124 → 126 (+1,6 %), tonalidad 8A → 9A (adyacente), energía sube levemente, sonido muy parecido (similitud 0,82)».

5.  **Comparación.** La similitud de IA se puede activar o desactivar (RF-12). Las transiciones de ambas variantes se presentan a oyentes en una prueba a ciegas (RF-13) para medir si la IA mejora la preferencia.

| Entrada                               | Proceso                                         | Salida                                          |
|---------------------------------------|-------------------------------------------------|-------------------------------------------------|
| Audio de la canción                   | Modelo preentrenado → vector de características | Embedding guardado en DynamoDB                  |
| Canción actual y biblioteca analizada | Reglas + similitud de coseno + pesos            | Lista ordenada de candidatas con su explicación |

### 7.3. Beneficio para el usuario

- **Mejores sugerencias:** las candidatas, además de ser técnicamente mezclables, tienen un sonido parecido, lo que reduce saltos bruscos de estilo.

- **Sin conocimiento de DJ:** la explicación permite entender la decisión sin saber de tonalidades ni BPM, y corregirla si no convence (RF-08).

- **Aporte medible:** el efecto de la IA se demuestra con los datos de la prueba a ciegas. Si la IA no mejorara la preferencia de los oyentes, también sería un resultado válido del proyecto.

### 7.4. Limitaciones

- La similitud depende de lo que el modelo aprendió con AudioSet, que no está enfocado solo en música de baile.

- El modelo aumenta el tamaño de la imagen del worker y el tiempo de análisis; por eso se ejecuta una sola vez por canción, en segundo plano.

## 8. Documentación oficial consultada y decisiones derivadas

Cada decisión de arquitectura se contrastó con la documentación oficial del servicio o la librería. La tabla resume qué se verificó y cómo influyó en el diseño.

| Documentación                                                                                                                                                                                                                                                     | Lo que se verificó                                                                                          | Decisión en NEURA MIX                                                                                                          |
|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------|
| [Lambda quotas](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html)                                                                                                                                                                          | Memoria de 128 a 10 240 MB, imágenes de contenedor de hasta 10 GB y carga útil síncrona de 6 MB.            | Los workers usan imagen de contenedor por el peso de las librerías y del modelo; el audio no viaja en las peticiones a la API. |
| [Uploading objects with presigned URLs](https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html)                                                                                                                                      | Una URL firmada permite subir un objeto sin credenciales de AWS en el cliente, por tiempo limitado.         | El navegador sube y descarga el audio directamente con S3.                                                                     |
| [S3 Event Notifications](https://docs.aws.amazon.com/AmazonS3/latest/userguide/EventNotifications.html)                                                                                                                                                           | S3 puede notificar la creación de objetos a una cola de SQS.                                                | El análisis se inicia automáticamente al terminar la carga.                                                                    |
| [Using Lambda with Amazon SQS](https://docs.aws.amazon.com/lambda/latest/dg/with-sqs.html) y [Dead-letter queues](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html)                                         | Lambda lee lotes de la cola y los mensajes que fallan varias veces pueden apartarse en una cola de errores. | Reintentos y aislamiento de archivos dañados (RNF-09).                                                                         |
| [JWT authorizers](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html)                                                                                                                                                      | API Gateway (HTTP API) valida tokens emitidos por Cognito sin código adicional.                             | La autenticación de la API no se programa en Lambda.                                                                           |
| [Restrict access to an S3 origin](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html)                                                                                                               | CloudFront puede leer un bucket privado mediante control de acceso de origen.                               | El bucket del frontend no es público (RNF-07).                                                                                 |
| [IAM best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html)                                                                                                                                                                        | Se recomienda conceder el mínimo privilegio y usar credenciales temporales.                                 | Un rol por función y despliegue desde GitHub con OIDC, sin claves guardadas.                                                   |
| [librosa](https://librosa.org/doc/main/generated/librosa.beat.beat_track.html), [Essentia](https://essentia.upf.edu/reference/std_KeyExtractor.html), [pyrubberband](https://pyrubberband.readthedocs.io/en/latest/generated/pyrubberband.pyrb.time_stretch.html) | Funciones disponibles para seguimiento de pulsos, estimación de tonalidad y estiramiento de tiempo.         | Se usan librerías existentes en lugar de implementar los algoritmos desde cero.                                                |
| [PANNs](https://arxiv.org/abs/1912.10211v5)                                                                                                                                                                                                                       | Modelos de audio preentrenados con AudioSet, publicados para PyTorch.                                       | Se usa un modelo preentrenado para los embeddings; no se entrena uno propio.                                                   |

## 9. Referencias

Documentación oficial consultada el 8 de diciembre de 2026.

**Amazon Web Services**

- Amazon Web Services. (s. f.). *Uploading objects with presigned URLs*. Amazon S3 User Guide. https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html

- Amazon Web Services. (s. f.). *Amazon S3 Event Notifications*. Amazon S3 User Guide. https://docs.aws.amazon.com/AmazonS3/latest/userguide/EventNotifications.html

- Amazon Web Services. (s. f.). *Restrict access to an Amazon S3 origin*. Amazon CloudFront Developer Guide. https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html

- Amazon Web Services. (s. f.). *User pools*. Amazon Cognito Developer Guide. https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools.html

- Amazon Web Services. (s. f.). *Control access to HTTP APIs with JWT authorizers in API Gateway*. Amazon API Gateway Developer Guide. https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html

- Amazon Web Services. (s. f.). *Lambda quotas*. AWS Lambda Developer Guide. https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html

- Amazon Web Services. (s. f.). *Deploy Python Lambda functions with container images*. AWS Lambda Developer Guide. https://docs.aws.amazon.com/lambda/latest/dg/python-image.html

- Amazon Web Services. (s. f.). *Using Lambda with Amazon SQS*. AWS Lambda Developer Guide. https://docs.aws.amazon.com/lambda/latest/dg/with-sqs.html

- Amazon Web Services. (s. f.). *Using dead-letter queues in Amazon SQS*. Amazon SQS Developer Guide. https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html

- Amazon Web Services. (s. f.). *What is Amazon DynamoDB?* Amazon DynamoDB Developer Guide. https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Introduction.html

- Amazon Web Services. (s. f.). *What is Amazon Elastic Container Registry?* Amazon ECR User Guide. https://docs.aws.amazon.com/AmazonECR/latest/userguide/what-is-ecr.html

- Amazon Web Services. (s. f.). *What is Amazon CloudWatch?* Amazon CloudWatch User Guide. https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/WhatIsCloudWatch.html

- Amazon Web Services. (s. f.). *Security best practices in IAM*. AWS IAM User Guide. https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html

- Amazon Web Services. (s. f.). *What is the AWS Serverless Application Model (AWS SAM)?* https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/what-is-sam.html

- Amazon Web Services. (s. f.). *Managing your costs with AWS Budgets*. AWS Cost Management User Guide. https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html

- Amazon Web Services. (s. f.). *Boto3 documentation*. https://docs.aws.amazon.com/boto3/latest/

- Amazon Web Services. (s. f.). *Authenticate existing React application users by using Amazon Cognito and AWS Amplify UI*. AWS Prescriptive Guidance. https://docs.aws.amazon.com/prescriptive-guidance/latest/patterns/authenticate-react-app-users-cognito-amplify-ui.html

**Integración y frontend**

- GitHub. (s. f.). *Configuring OpenID Connect in Amazon Web Services*. GitHub Docs. https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws

- Meta Open Source. (s. f.). *React*. https://react.dev/

- MDN Web Docs. (s. f.). *Web Audio API*. Mozilla. https://developer.mozilla.org/Web/API/Web_Audio_API

**Audio e inteligencia artificial**

- librosa development team. (s. f.). *librosa.beat.beat_track*. https://librosa.org/doc/main/generated/librosa.beat.beat_track.html

- Music Technology Group, Universitat Pompeu Fabra. (s. f.). *KeyExtractor*. Essentia. https://essentia.upf.edu/reference/std_KeyExtractor.html

- PyTorch Foundation. (s. f.). *torch.hub*. PyTorch documentation. https://docs.pytorch.org/docs/2.12/hub.html

- pyrubberband. (s. f.). *pyrubberband.pyrb.time_stretch*. https://pyrubberband.readthedocs.io/en/latest/generated/pyrubberband.pyrb.time_stretch.html

- Kong, Q., Cao, Y., Iqbal, T., Wang, Y., Wang, W., & Plumbley, M. D. (2020). PANNs: Large-scale pretrained audio neural networks for audio pattern recognition. *IEEE/ACM Transactions on Audio, Speech, and Language Processing, 28*, 2880–2894. https://arxiv.org/abs/1912.10211

- McFee, B., Raffel, C., Liang, D., Ellis, D. P. W., McVicar, M., Battenberg, E., & Nieto, O. (2015). librosa: Audio and music signal analysis in Python. *Proceedings of the 14th Python in Science Conference*, 18–24. https://doi.org/10.25080/Majora-7b98e3ed-003

**Calidad**

- International Organization for Standardization & International Electrotechnical Commission. (2023). *Systems and software engineering — SQuaRE — Product quality model* (ISO/IEC 25010:2023). https://www.iso.org/standard/78176.html
