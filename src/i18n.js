import * as Localization from 'expo-localization';
import { I18n } from 'i18n-js';

const i18n = new I18n({
  en: { start: "Start", stop: "Stop" },
  es: { start: "Iniciar", stop: "Parar" }
});

i18n.locale = Localization.locale;
export default i18n;