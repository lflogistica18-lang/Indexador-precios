# 🚀 Setup — Calculadora IPC en Claude Desktop

## Archivos

```
claude-project/
├── INSTRUCCIONES_PROYECTO.md   ← Pegar en "Custom Instructions"
├── artifact-indexador.tsx       ← Subir como "Project Knowledge"
└── SETUP.md                    ← Esta guía
```

## Paso 1: Crear Proyecto en Claude
1. **claude.ai** → Projects → **"+ Create Project"**
2. Nombre: `Calculadora IPC`
3. Descripción: `Calculadora de ajuste por inflación con datos INDEC y dólar`

## Paso 2: Pegar Instrucciones
1. ⚙️ Settings → **"Custom Instructions"**
2. Pegá todo el contenido de `INSTRUCCIONES_PROYECTO.md`

## Paso 3: Subir Artifact como Knowledge
1. **"Project Knowledge"** → **"Upload file"**
2. Subí `artifact-indexador.tsx`

## Paso 4: Usar
Escribí: **"Abrí el indexador"**

### Funciones incluidas:
- ✅ Cotización dólar blue/oficial (dolarapi.com)
- ✅ Calculadora de ajuste por período (capitalización compuesta)
- ✅ KPIs: Acumulada anual, Ajuste período, Estado INDEC
- ✅ Historial semestral con tags Oficial/Proy.
- ✅ Gráfico de tendencia con selector de rango + toggle interanual
- ✅ Datos fallback si la API falla
