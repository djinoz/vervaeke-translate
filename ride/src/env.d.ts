declare module '*.css?inline' {
  const css: string;
  export default css;
}

declare module '*.json' {
  const value: unknown;
  export default value;
}
