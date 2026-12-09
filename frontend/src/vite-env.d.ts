/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DEMO_EMAIL?: string;
  readonly VITE_DEMO_PASSWORD?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  __auth_token?: string;
}

declare module 'jspdf/dist/jspdf.es.js' {
  const JsPDF: any;
  export default JsPDF;
  export { JsPDF as jsPDF };
}
