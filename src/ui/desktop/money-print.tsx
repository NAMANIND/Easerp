/** Put once on a printable page: hides the sidebar, top bar and anything marked .no-print when printing. */
export function PrintStyles() {
  return <style>{`@media print { aside, header.sticky, .no-print { display: none !important; } main { max-width: none !important; padding: 0 !important; } body { background: #fff !important; } }`}</style>;
}
