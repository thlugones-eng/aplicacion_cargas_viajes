/**
 * ============================================================================
 *  RUTA CONTROL — Backend Google Apps Script (Google Sheets + Google Drive)
 * ============================================================================
 *  Instrucciones rápidas:
 *  1. Abrí un Google Sheets nuevo (o existente) en tu cuenta de Google.
 *  2. Menú: Extensiones -> Apps Script.
 *  3. Borrá el contenido por defecto y pegá todo este archivo.
 *  4. (Opcional) Cambiá API_KEY abajo si querés exigir una clave de empresa.
 *  5. Guardá (Ctrl+S) -> Implementar -> Nueva implementación -> Aplicación web:
 *       - Ejecutar como: Yo
 *       - Quién tiene acceso: Cualquier persona
 *  6. Copiá la URL de la aplicación web y pegala en Configuración de index.html.
 * ============================================================================
 */

var API_KEY = ''; // Opcional: ej. 'MI-CLAVE-TRANSPORTE-2026'. Si queda vacío, no exige clave.
var DRIVE_FOLDER_NAME = 'RutaControl_Comprobantes';

var SHEETS_SCHEMA = {
  Config: ['key', 'value'],
  Clientes: [
    'id', 'nombre', 'cuit', 'condicionIva', 'contacto', 'telefono',
    'email', 'tarifaRef', 'notas', 'activo'
  ],
  Flota: [
    'id', 'patente', 'tipo', 'marca', 'modelo', 'anio', 'kmActual',
    'kmUltimoService', 'intervaloServiceKm', 'kmGomasActual', 'vidaUtilGomasKm',
    'cargaPromedioTn', 'capacidadMaxTn', 'frenosSalud', 'filtrosSalud',
    'vtoRto', 'vtoSeguro', 'vtoRuta', 'vtoSenasa', 'estado', 'notas',
    'configEjes', 'ruedas'
  ],
  Choferes: [
    'id', 'nombre', 'dniCuil', 'telefono', 'pin', 'esAdmin', 'tarifaFijaViaje',
    'vtoLicencia', 'vtoLinti', 'vtoPsicofisico', 'camionHabitualId', 'activo', 'notas'
  ],
  Fleteros: [
    'id', 'nombre', 'cuit', 'telefono', 'patenteHabitual', 'choferHabitual',
    'tarifaFijaViaje', 'activo', 'notas'
  ],
  Viajes: [
    'id', 'fecha', 'fechaEntrega', 'clienteId', 'origen', 'destino', 'remito',
    'mercaderia', 'pesoTn', 'kmEstimados', 'modalidad', 'camionId', 'semiId',
    'choferId', 'fleteroId', 'patenteExterna', 'choferExterno',
    'montoFlete', 'discriminaIva', 'ivaMonto', 'totalCliente',
    'tarifaChofer', 'tarifaFletero', 'estado', 'remitoFotoUrl',
    'remitoFotoNombre', 'observaciones', 'obsEntrega', 'updatedAt'
  ],
  Gastos: [
    'id', 'viajeId', 'camionId', 'choferId', 'fecha', 'categoria',
    'descripcion', 'litros', 'monto', 'pendienteRevision',
    'ticketFotoUrl', 'ticketFotoNombre', 'origenCarga', 'updatedAt'
  ],
  Mantenimientos: [
    'id', 'unidadId', 'fecha', 'km', 'tipo', 'taller', 'costo', 'notas'
  ],
  Adelantos: [
    'id', 'choferId', 'fecha', 'mes', 'tipo', 'monto', 'descripcion'
  ],
  Liquidaciones: [
    'id', 'tipoPersona', 'personaId', 'mes', 'cantidadViajes',
    'tarifaUnitaria', 'subtotalViajes', 'viaticos', 'adelantos',
    'totalNeto', 'estado', 'fechaPago', 'medioPago', 'notas'
  ],
  CierresClientes: [
    'id', 'clienteId', 'mes', 'cantidadViajes', 'totalMes',
    'montoCobrado', 'estado', 'fechaCobro', 'medioPago', 'notas'
  ]
};

/**
 * Inicializa todas las pestañas necesarias y la carpeta de Drive.
 */
function ensureSetup_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var created = [];

  Object.keys(SHEETS_SCHEMA).forEach(function(sheetName) {
    var sheet = ss.getSheetByName(sheetName);
    var headers = SHEETS_SCHEMA[sheetName];
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length)
        .setFontWeight('bold')
        .setBackground('#1e293b')
        .setFontColor('#f8fafc');
      sheet.setFrozenRows(1);
      created.push(sheetName);
    } else if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.setFrozenRows(1);
    } else {
      // Asegurar columnas faltantes si se actualizó el esquema
      var currentHeaders = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
      headers.forEach(function(h) {
        if (currentHeaders.indexOf(h) === -1) {
          sheet.getRange(1, currentHeaders.length + 1).setValue(h);
          currentHeaders.push(h);
        }
      });
    }
  });

  var folder = getOrCreateDriveFolder_();
  return {
    spreadsheetName: ss.getName(),
    spreadsheetUrl: ss.getUrl(),
    createdSheets: created,
    driveFolderUrl: folder.getUrl()
  };
}

function getOrCreateDriveFolder_() {
  var folders = DriveApp.getFoldersByName(DRIVE_FOLDER_NAME);
  if (folders.hasNext()) {
    return folders.next();
  }
  return DriveApp.createFolder(DRIVE_FOLDER_NAME);
}

function getOrCreateSubfolder_(parentFolder, name) {
  var folders = parentFolder.getFoldersByName(name);
  if (folders.hasNext()) {
    return folders.next();
  }
  return parentFolder.createFolder(name);
}

/**
 * Lee una pestaña y la convierte a arreglo de objetos JSON.
 */
function readSheetObjects_(sheetName) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return [];

  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  var rows = [];

  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var isEmpty = row.every(function(cell) {
      return cell === '' || cell === null || cell === undefined;
    });
    if (isEmpty) continue;

    var obj = {};
    for (var j = 0; j < headers.length; j++) {
      var val = row[j];
      if (val instanceof Date) {
        val = Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
      }
      obj[headers[j]] = val;
    }
    rows.push(obj);
  }
  return rows;
}

/**
 * Reemplaza todos los registros de una pestaña (usado en sincronización completa).
 */
function writeSheetObjects_(sheetName, items) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  var headers = SHEETS_SCHEMA[sheetName];
  if (!sheet || !headers) return;

  sheet.clearContents();
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);

  if (!items || !items.length) return;

  var matrix = items.map(function(item) {
    return headers.map(function(h) {
      var v = item[h];
      if (v === undefined || v === null) return '';
      if (typeof v === 'object') return JSON.stringify(v);
      return v;
    });
  });

  sheet.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
}

/**
 * Inserta o actualiza un único registro por ID en una pestaña.
 */
function upsertRecord_(sheetName, record) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  var headers = SHEETS_SCHEMA[sheetName];
  if (!sheet || !headers) throw new Error('Hoja desconocida: ' + sheetName);

  var keyField = sheetName === 'Config' ? 'key' : 'id';
  var targetId = String(record[keyField] || '');
  if (!targetId) throw new Error('Registro sin identificador (' + keyField + ')');

  var rowValues = headers.map(function(h) {
    var v = record[h];
    if (v === undefined || v === null) return '';
    if (typeof v === 'object') return JSON.stringify(v);
    return v;
  });

  var lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    var keyColIndex = headers.indexOf(keyField) + 1;
    var existingIds = sheet.getRange(2, keyColIndex, lastRow - 1, 1).getValues();
    for (var i = 0; i < existingIds.length; i++) {
      if (String(existingIds[i][0]) === targetId) {
        sheet.getRange(i + 2, 1, 1, headers.length).setValues([rowValues]);
        return { updated: true, row: i + 2 };
      }
    }
  }

  sheet.appendRow(rowValues);
  return { created: true, row: sheet.getLastRow() };
}

/**
 * Elimina un registro por ID en una pestaña.
 */
function deleteRecord_(sheetName, id) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  var headers = SHEETS_SCHEMA[sheetName];
  if (!sheet || !headers || sheet.getLastRow() < 2) return { deleted: false };

  var keyField = sheetName === 'Config' ? 'key' : 'id';
  var keyColIndex = headers.indexOf(keyField) + 1;
  var existingIds = sheet.getRange(2, keyColIndex, sheet.getLastRow() - 1, 1).getValues();
  for (var i = existingIds.length - 1; i >= 0; i--) {
    if (String(existingIds[i][0]) === String(id)) {
      sheet.deleteRow(i + 2);
      return { deleted: true };
    }
  }
  return { deleted: false };
}

/**
 * Sube una imagen base64 comprimida a Google Drive organizada por mes (YYYY-MM).
 */
function uploadImageToDrive_(payload) {
  var root = getOrCreateDriveFolder_();
  var monthTag = payload.month || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM');
  var subFolder = getOrCreateSubfolder_(root, monthTag);

  var dataUrl = String(payload.base64 || '');
  var match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  var mimeType = match ? match[1] : (payload.mimeType || 'image/jpeg');
  var rawBase64 = match ? match[2] : dataUrl;

  var bytes = Utilities.base64Decode(rawBase64);
  var safeName = String(payload.fileName || ('comprobante_' + Date.now() + '.jpg'))
    .replace(/[^a-zA-Z0-9._-]/g, '_');

  var blob = Utilities.newBlob(bytes, mimeType, safeName);
  var file = subFolder.createFile(blob);

  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (err) {
    // En cuentas Workspace restringidas puede fallar el sharing público; el link igual funciona para el dueño.
  }

  var fileId = file.getId();
  return {
    fileId: fileId,
    fileName: safeName,
    url: 'https://drive.google.com/file/d/' + fileId + '/view',
    thumbnailUrl: 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w1000'
  };
}

function getAllState_() {
  ensureSetup_();
  return {
    config: readSheetObjects_('Config'),
    clientes: readSheetObjects_('Clientes'),
    flota: readSheetObjects_('Flota'),
    choferes: readSheetObjects_('Choferes'),
    fleteros: readSheetObjects_('Fleteros'),
    viajes: readSheetObjects_('Viajes'),
    gastos: readSheetObjects_('Gastos'),
    mantenimientos: readSheetObjects_('Mantenimientos'),
    adelantos: readSheetObjects_('Adelantos'),
    liquidaciones: readSheetObjects_('Liquidaciones'),
    cierresClientes: readSheetObjects_('CierresClientes'),
    serverTime: new Date().toISOString()
  };
}

function checkApiKey_(provided) {
  if (!API_KEY) return true;
  return String(provided || '') === String(API_KEY);
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Endpoint GET: ping, init, pull (syncAll)
 */
function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    if (!checkApiKey_(params.apiKey)) {
      return jsonResponse_({ ok: false, error: 'Clave de empresa (API_KEY) inválida.' });
    }

    var action = params.action || 'ping';
    if (action === 'ping' || action === 'init') {
      var info = ensureSetup_();
      return jsonResponse_({ ok: true, action: action, info: info });
    }
    if (action === 'syncAll') {
      var state = getAllState_();
      return jsonResponse_({ ok: true, data: state });
    }
    return jsonResponse_({ ok: false, error: 'Acción GET no soportada: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Endpoint POST: init, syncAll, pushAll, upsert, delete, uploadImage, batchQueue
 * Nota: el cliente envía Content-Type: text/plain;charset=utf-8 para evitar preflight CORS.
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
    var body = e && e.postData && e.postData.contents ? JSON.parse(e.postData.contents) : {};

    if (!checkApiKey_(body.apiKey)) {
      return jsonResponse_({ ok: false, error: 'Clave de empresa (API_KEY) inválida.' });
    }

    var action = body.action || '';

    if (action === 'init' || action === 'ping') {
      var info = ensureSetup_();
      return jsonResponse_({ ok: true, info: info });
    }

    if (action === 'syncAll') {
      return jsonResponse_({ ok: true, data: getAllState_() });
    }

    if (action === 'pushAll') {
      ensureSetup_();
      var payload = body.data || {};
      var map = {
        config: 'Config',
        clientes: 'Clientes',
        flota: 'Flota',
        choferes: 'Choferes',
        fleteros: 'Fleteros',
        viajes: 'Viajes',
        gastos: 'Gastos',
        mantenimientos: 'Mantenimientos',
        adelantos: 'Adelantos',
        liquidaciones: 'Liquidaciones',
        cierresClientes: 'CierresClientes'
      };
      Object.keys(map).forEach(function(k) {
        if (Array.isArray(payload[k])) {
          writeSheetObjects_(map[k], payload[k]);
        }
      });
      return jsonResponse_({ ok: true, savedAt: new Date().toISOString() });
    }

    if (action === 'upsert') {
      ensureSetup_();
      var res = upsertRecord_(body.sheet, body.record);
      return jsonResponse_({ ok: true, result: res });
    }

    if (action === 'delete') {
      ensureSetup_();
      var delRes = deleteRecord_(body.sheet, body.id);
      return jsonResponse_({ ok: true, result: delRes });
    }

    if (action === 'uploadImage') {
      ensureSetup_();
      var uploaded = uploadImageToDrive_(body);
      return jsonResponse_({ ok: true, file: uploaded });
    }

    if (action === 'batchQueue') {
      ensureSetup_();
      var ops = Array.isArray(body.ops) ? body.ops : [];
      var results = [];

      ops.forEach(function(op) {
        if (op.type === 'uploadAndUpsert') {
          var rec = op.record || {};
          if (op.image && op.image.base64) {
            var up = uploadImageToDrive_(op.image);
            if (op.urlField) rec[op.urlField] = up.url;
            if (op.nameField) rec[op.nameField] = up.fileName;
          }
          results.push(upsertRecord_(op.sheet, rec));
        } else if (op.type === 'upsert') {
          results.push(upsertRecord_(op.sheet, op.record));
        } else if (op.type === 'delete') {
          results.push(deleteRecord_(op.sheet, op.id));
        }
      });

      return jsonResponse_({ ok: true, processed: results.length, data: getAllState_() });
    }

    return jsonResponse_({ ok: false, error: 'Acción POST no soportada: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  } finally {
    try { lock.releaseLock(); } catch (e2) {}
  }
}
