import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check, environmentProblems, styleProblems, templateProblems } from './check.mjs';

const lines = (found) => found.map((f) => f.line);

test('this repository keeps its own rules', () => {
  const { problems, looked } = check(process.cwd());
  assert.deepEqual(problems, []);
  assert.ok(looked > 10);
});

test('a colour or a size outside the theme is found, with its line', () => {
  assert.deepEqual(lines(styleProblems('a {\n  color: #1f5f5b;\n  margin: 12px 0;\n  color: rgb(1, 2, 3);\n}')), [2, 3, 4]);
  assert.deepEqual(styleProblems('a {\n  color: var(--mat-sys-primary);\n  margin: 0 var(--space-1);\n  flex: 3 1 14rem; /* 12px */\n}\n@media (max-width: 600px) {}\n#main { top: 0; }'), []);
  assert.deepEqual(lines(styleProblems('a { color: red !important; }')), [1]);
});

test('of a component only its styles count', () => {
  const component = "const id = '#fff000;';\n@Component({\n  styles: `\n    p {\n      margin: 3px;\n    }\n  `,\n})\nexport class A { a = ': 5px'; }";
  assert.deepEqual(lines(styleProblems(component, true)), [5]);
  assert.deepEqual(styleProblems("const a = ': 5px;';", true), []);
});

test('a text in a template is found, texts of the person and code are not', () => {
  assert.deepEqual(lines(templateProblems('<h1>{{ t().title }}</h1>\n<p>Your orders</p>\n<button aria-label="Close">{{ x }}</button>\n<p style="top:0"></p>')).sort(), [2, 3, 4]);
  assert.deepEqual(templateProblems('@if (orders(); as all) {\n  <a [title]="t().a" class="big one">{{\n    all\n  }}</a>\n} @else {\n  <!-- Not shown -->\n}'), []);
  assert.equal(templateProblems('<p>Вашите поръчки</p>').length, 1);
});

test('a sign-in the web server does not allow is found before a browser refuses it', () => {
  const server = 'map "" $sign_in { default "https://login.example"; }';
  assert.deepEqual(environmentProblems('{"signIn":{"authority":"https://login.example/realms/a"}}', server), []);
  assert.match(environmentProblems('{"signIn":{"authority":"https://other.example"}}', server)[0].text, /asks https:\/\/other\.example, but environment\.conf allows https:\/\/login\.example/);
  assert.match(environmentProblems('{"signIn":{"authority":"https://login.example","metadata":{"token_endpoint":"https://token.example/t"}}}', server)[0].text, /token\.example/);
  assert.equal(environmentProblems('{"signIn":{"authority":"https://login.example"}}', '').length, 1);
});
