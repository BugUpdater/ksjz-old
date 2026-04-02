// declare const __PAGE_PORT_MAP__: Record<string, number>;

declare module 'virtual:page-port-map' {
  const portMap: Record<string, number>;
  export default portMap;
}

declare module 'virtual:tmpl-port-map' {
  const portMap: Record<string, number>;
  export default portMap;
}
