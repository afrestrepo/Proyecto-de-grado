import * as XLSX from "xlsx";

const isYes = (value: unknown) => String(value ?? "").trim().toLowerCase() === "sí";

export function downloadAssetTemplate() {
  const templateData = [
    // Información básica
    { Campo: "ID", Valor: "empresa-001" },
    { Campo: "Nombre", Valor: "TechSoluciones S.A." },
    { Campo: "Descripción", Valor: "Empresa de desarrollo de software con enfoque en soluciones empresariales." },

    // Dispositivos
    { Campo: "Dispositivos: Computador de escritorio", Valor: "Sí/No" },
    { Campo: "Dispositivos: Laptop", Valor: "Sí/No" },
    { Campo: "Dispositivos: Celular convencional", Valor: "Sí/No" },
    { Campo: "Dispositivos: Celular inteligente", Valor: "Sí/No" },
    { Campo: "Dispositivos: Teléfono fijo", Valor: "Sí/No" },
    { Campo: "Dispositivos: Captura DMC", Valor: "Sí/No" },
    { Campo: "Dispositivos: Datafono", Valor: "Sí/No" },
    { Campo: "Dispositivos: Radioteléfono", Valor: "Sí/No" },
    { Campo: "Dispositivos: Lector de códigos", Valor: "Sí/No" },
    { Campo: "Dispositivos: Agenda personal", Valor: "Sí/No" },
    { Campo: "Dispositivos: Wearables", Valor: "Sí/No" },
    { Campo: "Dispositivos: Dispositivos de red", Valor: "Sí/No" },

    // Software General
    { Campo: "Software General: Navegador de internet", Valor: "Sí/No" },
    { Campo: "Software General: Sistema operativo", Valor: "Sí/No" },
    { Campo: "Software General: Sistema operativo móvil", Valor: "Sí/No" },
    { Campo: "Software General: Administrador de correo electrónico", Valor: "Sí/No" },
    { Campo: "Software General: Software ofimático", Valor: "Sí/No" },
    { Campo: "Software General: Antivirus", Valor: "Sí/No" },
    { Campo: "Software General: Servidor web", Valor: "Sí/No" },
    { Campo: "Software General: Gestión de operación", Valor: "Sí/No" },
    { Campo: "Software General: Base de datos", Valor: "Sí/No" },
    { Campo: "Software General: Seguridad", Valor: "Sí/No" },
    { Campo: "Software General: Gestión de red", Valor: "Sí/No" },
    { Campo: "Software General: Cuáles aplicaciones", Valor: "ej.: Microsoft Office, Google Chrome" },

    // Software Específico
    { Campo: "Software Específico: ERP", Valor: "Sí/No" },
    { Campo: "Software Específico: CRM", Valor: "Sí/No" },
    { Campo: "Software Específico: Cuáles aplicaciones", Valor: "ej.:  SAP, Salesforce" },

    // Servicios Web
    { Campo: "Servicios Web: Servicios web para clientes", Valor: "ej.:  Google Analytics, HubSpot" },
    { Campo: "Servicios Web: Servicios web para operación", Valor: "ej.:  Slack, Trello" },

    // Acceso de Personas
    { Campo: "Acceso de Personas: Apps/Servicios de internet", Valor: "Sí/No" },
    { Campo: "Acceso de Personas: Admin de dispositivos", Valor: "Sí/No" },
    { Campo: "Acceso de Personas: Admin de redes/servidores", Valor: "Sí/No" },
    { Campo: "Acceso de Personas: Admin de apps", Valor: "Sí/No" },
    { Campo: "Acceso de Personas: Admin de servicio web", Valor: "Sí/No" },

    // Información de Clientes
    { Campo: "Información de Clientes: Personal - Nombre", Valor: "Sí/No" },
    { Campo: "Información de Clientes: Personal - Identificación", Valor: "Sí/No" },
    { Campo: "Información de Clientes: Personal - Dirección", Valor: "Sí/No" },
    { Campo: "Información de Clientes: Personal - Teléfono", Valor: "Sí/No" },
    { Campo: "Información de Clientes: General - ID requisición de compra", Valor: "Sí/No" },
    { Campo: "Información de Clientes: General - ID recibo de pago", Valor: "Sí/No" },

    // Datos Corporativos
    { Campo: "Datos Corporativos: Nombre", Valor: "Sí/No" },
    { Campo: "Datos Corporativos: NIT", Valor: "Sí/No" },
    { Campo: "Datos Corporativos: Dirección", Valor: "Sí/No" },
    { Campo: "Datos Corporativos: Teléfono", Valor: "Sí/No" },
    { Campo: "Datos Corporativos: Redes sociales", Valor: "Sí/No" },
    { Campo: "Datos Corporativos: Medios de comunicación", Valor: "Sí/No" },

    // Datos Empleados
    { Campo: "Datos Empleados: Nombre", Valor: "Sí/No" },
    { Campo: "Datos Empleados: NIT", Valor: "Sí/No" },
    { Campo: "Datos Empleados: Dirección", Valor: "Sí/No" },
    { Campo: "Datos Empleados: Teléfono", Valor: "Sí/No" },
    { Campo: "Datos Empleados: Redes sociales", Valor: "Sí/No" },
    { Campo: "Datos Empleados: Medios de comunicación", Valor: "Sí/No" },
  ];
  const worksheet = XLSX.utils.json_to_sheet(templateData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Template");
  XLSX.writeFile(workbook, "template_identificacion.xlsx");
}

export function processAssetExcelData(excelRow: Record<string, any>): any {
    return {
      id: excelRow["ID"] || "",
      name: excelRow["Nombre"] || "",
      description: excelRow["Descripción"] || "",

      dispositivos: {
        computador_escritorio: isYes(excelRow["Dispositivos: Computador de escritorio"]),
        laptop: isYes(excelRow["Dispositivos: Laptop"]),
        celular_convencional: isYes(excelRow["Dispositivos: Celular convencional"]),
        celular_inteligente: isYes(excelRow["Dispositivos: Celular inteligente"]),
        telefono_fijo: isYes(excelRow["Dispositivos: Teléfono fijo"]),
        captura_dmc: isYes(excelRow["Dispositivos: Captura DMC"]),
        datafono: isYes(excelRow["Dispositivos: Datafono"]),
        radiotelefono: isYes(excelRow["Dispositivos: Radioteléfono"]),
        lector_codigos: isYes(excelRow["Dispositivos: Lector de códigos"]),
        agenda_personal: isYes(excelRow["Dispositivos: Agenda personal"]),
        wearables: isYes(excelRow["Dispositivos: Wearables"]),
        dispositivos_red: isYes(excelRow["Dispositivos: Dispositivos de red"]),
      },

      software: {
        general: {
          navegador_internet: isYes(excelRow["Software General: Navegador de internet"]),
          sistema_operativo: isYes(excelRow["Software General: Sistema operativo"]),
          sistema_operativo_movil: isYes(excelRow["Software General: Sistema operativo móvil"]),
          administrador_correo_elec: isYes(excelRow["Software General: Administrador de correo electrónico"]),
          software_ofimatico: isYes(excelRow["Software General: Software ofimático"]),
          antivirus: isYes(excelRow["Software General: Antivirus"]),
          servidor_web: isYes(excelRow["Software General: Servidor web"]),
          gestion_operacion: isYes(excelRow["Software General: Gestión de operación"]),
          base_datos: isYes(excelRow["Software General: Base de datos"]),
          seguridad: isYes(excelRow["Software General: Seguridad"]),
          gestion_red: isYes(excelRow["Software General: Gestión de red"]),
          cuales_aplicaciones: excelRow["Software General: Cuáles aplicaciones"]
            ? excelRow["Software General: Cuáles aplicaciones"].split(", ").map((app: string) => app.trim())
            : [],
        },
        especifico: {
          erp: isYes(excelRow["Software Específico: ERP"]),
          crm: isYes(excelRow["Software Específico: CRM"]),
          cuales_aplicaciones: excelRow["Software Específico: Cuáles aplicaciones"]
            ? excelRow["Software Específico: Cuáles aplicaciones"].split(", ").map((app: string) => app.trim())
            : [],
        },
      },

      servicios_web: {
        servicios_web_clientes: excelRow["Servicios Web: Servicios web para clientes"]
          ? excelRow["Servicios Web: Servicios web para clientes"].split(", ").map((service: string) => service.trim())
          : [],
        servicios_web_operacion: excelRow["Servicios Web: Servicios web para operación"]
          ? excelRow["Servicios Web: Servicios web para operación"].split(", ").map((service: string) => service.trim())
          : [],
      },

      acceso_personas: {
        apps_servicios_internet: isYes(excelRow["Acceso de Personas: Apps/Servicios de internet"]),
        admin_dispositivos: isYes(excelRow["Acceso de Personas: Admin de dispositivos"]),
        admin_redes_servidores: isYes(excelRow["Acceso de Personas: Admin de redes/servidores"]),
        admin_apps: isYes(excelRow["Acceso de Personas: Admin de apps"]),
        admin_servicio_web: isYes(excelRow["Acceso de Personas: Admin de servicio web"]),
      },

      informacion_clientes: {
        personal: {
          nombre: isYes(excelRow["Información de Clientes: Personal - Nombre"]),
          identificacion: isYes(excelRow["Información de Clientes: Personal - Identificación"]),
          direccion: isYes(excelRow["Información de Clientes: Personal - Dirección"]),
          telefono: isYes(excelRow["Información de Clientes: Personal - Teléfono"]),
        },
        general: {
          id_req_compra: isYes(excelRow["Información de Clientes: General - ID requisición de compra"]),
          id_recibo_pago: isYes(excelRow["Información de Clientes: General - ID recibo de pago"]),
        },
      },

      datos_corporativos: {
        nombre: isYes(excelRow["Datos Corporativos: Nombre"]),
        nit: isYes(excelRow["Datos Corporativos: NIT"]),
        direccion: isYes(excelRow["Datos Corporativos: Dirección"]),
        telefono: isYes(excelRow["Datos Corporativos: Teléfono"]),
        redes_sociales: isYes(excelRow["Datos Corporativos: Redes sociales"]),
        medios_comunicacion: isYes(excelRow["Datos Corporativos: Medios de comunicación"]),
      },

      datos_empleados: {
        nombre: isYes(excelRow["Datos Empleados: Nombre"]),
        nit: isYes(excelRow["Datos Empleados: NIT"]),
        direccion: isYes(excelRow["Datos Empleados: Dirección"]),
        telefono: isYes(excelRow["Datos Empleados: Teléfono"]),
        redes_sociales: isYes(excelRow["Datos Empleados: Redes sociales"]),
        medios_comunicacion: isYes(excelRow["Datos Empleados: Medios de comunicación"]),
      },

      vulnerableThreats: [],
      vulnerabilities: [],
      commonVulnerabilities: [],
    };
  }

export async function readAssetExcel(file: File): Promise<any> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(new Uint8Array(buffer), { type: "array" });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!firstSheet) throw new Error("El archivo no contiene una hoja de cálculo.");
  const rows = XLSX.utils.sheet_to_json<Record<string, any>>(firstSheet);
  if (!rows.length) throw new Error("El archivo Excel está vacío.");
  const flatData: Record<string, any> = {};
  rows.forEach((row) => { flatData[String(row.Campo ?? "").trim()] = row.Valor; });
  const asset = processAssetExcelData(flatData);
  if (!asset.id || !asset.name || !asset.description) {
    throw new Error("La plantilla debe incluir ID, Nombre y Descripción.");
  }
  return asset;
}
