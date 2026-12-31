import DefaultTheme from 'vitepress/theme';
import HealthCheck from './HealthCheck.vue';

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    // Vue only logs an error while drawing, so the build would publish a page that is cut off
    if (import.meta.env.SSR) app.config.throwUnhandledErrorInProduction = true;
    app.component('HealthCheck', HealthCheck);
  },
};
