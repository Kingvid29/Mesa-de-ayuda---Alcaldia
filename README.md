# Mesa de Ayuda TI · Alcaldía

La versión 0.53.0 se encuentra en [app/](app/). Incluye gestión de tickets, aprobaciones, salidas técnicas, reportes y una base de conocimiento. Es una demostración local con perfiles simulados. Usa únicamente datos de prueba.

## Ejecutar la aplicación

Con Node.js 26 y pnpm 11, desde la raíz del repositorio, ejecuta

~~~sh
cd app
pnpm install --frozen-lockfile --ignore-scripts
pnpm dev
~~~

Abre la dirección local que imprime Vite. Para verificar el proyecto desde la carpeta app, ejecuta

~~~sh
pnpm lint
pnpm test
pnpm build
~~~

## Datos e integraciones

El directorio de personal, el inventario y los archivos operativos del mapa son privados. Las funciones que dependen de ellos necesitan una importación local. Las pruebas correspondientes se omiten cuando faltan esos archivos. Consulta la [guía de configuración](app/README.md) para conocer las rutas y los comandos de importación.

Mantén los archivos privados en la carpeta local excluida de Git y las claves en un archivo .env. No uses contraseñas institucionales en la demostración.

El [prototipo HTML](mesa_de_ayuda_v0_46_necesita_mi_atencion.html) se conserva por compatibilidad. Para usar la aplicación React, sigue los pasos anteriores.
