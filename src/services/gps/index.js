// Este archivo re-exporta el módulo correcto según la plataforma.
// Metro bundler resuelve gps.native.js en iOS/Android
// y gps.web.js en web automáticamente cuando importas desde './gps/index.js'
// pero el truco es que el nombre del archivo debe ser 'index.js'
// y los archivos de plataforma deben llamarse igual con la extensión de plataforma.

export * from './gps.native';