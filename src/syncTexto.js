const dd = (n) => String(n).padStart(2, "0");
export function textoQuando(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d)) return null;
  const hoje = new Date();
  const hora = `${dd(d.getHours())}:${dd(d.getMinutes())}`;
  if (d.toDateString() === hoje.toDateString()) return `hoje às ${hora}`;
  return `${dd(d.getDate())}/${dd(d.getMonth() + 1)} às ${hora}`;
}

