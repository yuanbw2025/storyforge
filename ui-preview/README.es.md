# Vista previa de la nueva interfaz

Este directorio conserva 199 páginas de ejemplo con un estilo aprobado. Las vistas previas HTML independientes siguen sirviendo de referencia para el diseño visual. La aplicación en producción ya no monta estos componentes y todas las rutas del producto llevan a sus páginas reales. Los textos, los datos y las interacciones de las vistas previas solo ilustran el estilo.

- `src/catalog.ts` define los productos, las páginas, los campos y los identificadores internos de cobertura.
- `src/PreviewApp.tsx` gestiona el estado de visualización y los cuadros de diálogo; `src/main.tsx` es el punto de entrada HTML independiente. La vista previa independiente usa navegación por fragmentos de URL, mientras que la aplicación principal usa React Router. No comparten el estado de ejecución de las páginas.
- No importes el almacén de estado, la base de datos, la IA, el registro ni los servicios de negocio de la aplicación principal. No registres ningún service worker.
- Reutiliza las imágenes de ejemplo existentes en `public/demo-assets/mist-harbor` y `public/prototypes/tidewake-town/media`. Este directorio solo añade fondos para el marco de papel, mapas y unos pocos recursos de ejemplo locales.
- La vista previa pública no incluye las imágenes de referencia originales para el diseño procedentes de los documentos en la nube ni los materiales de revisión interna.

Vite usa un punto de entrada HTML independiente para la compilación. Ejecuta `npm run dev` y abre `/storyforge/ui-preview/index.html#home/today`. `npm run build` comprueba el TypeScript de la vista previa y genera la página. La vista previa HTML independiente no inicia la base de datos de la aplicación ni pasa por las rutas de la aplicación en producción. El punto de entrada de la vista previa conserva las reglas de exclusión de PWA existentes.

Las implementaciones futuras deben integrarse gradualmente con los contratos vigentes, producto por producto. Los estados de ejemplo, como «Guardado» y «Publicado», no representan funcionalidades reales del producto ni resultados de operaciones de escritura.

## Nueva navegación de la aplicación

- `/storyforge/`: nueva página de inicio; `/storyforge/long`: Narrativa larga, con funciones ya integradas.
- `/storyforge/short`, `/world`, `/script`, `/comic`, `/motion`, `/ttrpg`, `/chat`, `/town`, `/avg`, `/adventure` y `/openworld` (todos bajo la ruta base `/storyforge`): las páginas de cada producto en la aplicación de producción. Un segmento final opcional indica el ID de página, por ejemplo `/storyforge/short/intent`.
- Los nombres de los productos y su orden en la navegación superior proceden de `catalog.ts`. Los productos ya no se agrupan en «Otras obras».
- Solo el mecanismo de compatibilidad de la aplicación de producción redirige los antiguos enlaces profundos `?tab=...` al punto de entrada actual del producto. La nueva navegación superior y el enlace de vuelta al inicio no pasan por la antigua vista general.
- Las acciones de ejemplo de las páginas de vista previa solo modifican el estado en memoria: no crean obras, no adoptan contenido ni llaman a los modelos de la aplicación. Más adelante se sustituirán el contenido y las acciones de las páginas, producto por producto.

La vista previa estática independiente solo sirve como referencia de estilo. Ninguna etiqueta «Guardado» o «Publicado» ni ningún botón de ejemplo demuestran que esa función exista en el producto.
