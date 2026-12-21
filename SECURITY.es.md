# Política de seguridad

StoryForge almacena los manuscritos y los datos de los proyectos en el navegador del usuario. Los informes de seguridad sobre pérdida de datos, divulgación involuntaria, corrupción de datos al importar o exportar, exposición de credenciales o vulnerabilidades en las dependencias se consideran motivos para bloquear el lanzamiento.

## Versión compatible

Solo la confirmación más reciente de `main` y la última versión publicada en GitHub reciben correcciones de seguridad. Si usas un archivo de código fuente más antiguo, exporta una copia de seguridad en formato JSON antes de actualizar.

## Reporting

No abras una incidencia pública para una vulnerabilidad explotable ni incluyas en un informe manuscritos reales, claves de API, tokens de acceso, archivos de copia de seguridad ni datos personales.

Para este repositorio, utiliza la notificación privada de vulnerabilidades o el procedimiento de avisos de seguridad de GitHub. Incluye lo siguiente:

- el commit, la versión y el identificador de compilación afectados;
- los pasos para reproducir el problema con datos sintéticos;
- el comportamiento esperado y el observado;
- la evaluación del impacto;
- una propuesta de corrección, si está disponible.

## Proceso de respuesta

1. Confirma la recepción y reproduce el problema con datos sintéticos.
2. Clasifica primero los riesgos de pérdida de datos, de credenciales, de ejecución de código remoto y de integridad de las copias de seguridad.
3. Prepara una corrección en una rama distinta de `main` y cúbrela con pruebas de regresión.
4. Ejecuta todo el flujo de CI, la auditoría de dependencias de producción y las pruebas de navegador pertinentes.
5. Publica la corrección y divulga los detalles solo cuando los usuarios dispongan de una forma segura de actualizar.

Las dependencias de producción se comprueban con `npm run check:dependencies`. Un aviso de seguridad de gravedad moderada o superior que afecte a una dependencia de producción bloquea la CI hasta que se actualice la dependencia o se documente el aviso mediante una excepción de arquitectura temporal.
