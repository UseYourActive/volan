import DefaultTheme from 'vitepress/theme';
import HealthCheck from './HealthCheck.vue';
import MermaidDiagram from './MermaidDiagram.vue';

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    // Vue only logs an error while drawing, so the build would publish a page that is cut off
    if (import.meta.env.SSR) app.config.throwUnhandledErrorInProduction = true;
    app.component('HealthCheck', HealthCheck);
    app.component('MermaidDiagram', MermaidDiagram);
  },
};
