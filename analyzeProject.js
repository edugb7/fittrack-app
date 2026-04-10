import fs from "fs";
import path from "path";
import fetch from "node-fetch";
import { glob } from "glob";
import dotenv from "dotenv";

dotenv.config();

const API_KEY = process.env.CLAUDE_API_KEY;
const CLAUDE_API_URL = "https://api.anthropic.com/v1/complete";

// Función que envía código a Claude y recibe análisis
async function analyzeWithClaude(code, filePath) {
  const prompt = `
Analiza este archivo de frontend React y dame:
- Posibles errores o bugs
- Mejoras de rendimiento
- Buenas prácticas de código
- Recomendaciones de accesibilidad y mantenibilidad

Archivo: ${filePath}
Código:
${code}
`;

  const response = await fetch(CLAUDE_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": API_KEY,
    },
    body: JSON.stringify({
      model: "claude-2",
      prompt,
      max_tokens: 2000, // Puedes aumentar según la longitud del código
    }),
  });

  const data = await response.json();
  return data.completion || data.text || "No se recibió respuesta de Claude";
}

// Función principal que recorre todos los componentes React
async function analyzeProject() {
    const files = await glob("src/**/*.{js,jsx,ts,tsx}", { absolute: true });

  const report = [];

  for (const file of files) {
    const code = fs.readFileSync(file, "utf-8");
    console.log(`\n🔹 Analizando ${file} ...`);
    const result = await analyzeWithClaude(code, file);
    report.push({ file, analysis: result });
  }

  // Guardar informe completo
  fs.writeFileSync("claude_report.json", JSON.stringify(report, null, 2));
  console.log("\n✅ Análisis completo guardado en claude_report.json");
}

analyzeProject();