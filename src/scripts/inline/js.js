(function () {
  document.documentElement.setAttribute("data-js", "");
  try {
    localStorage.removeItem("gf-theme");
  } catch {
    // Storage bloqueado: nada a apagar.
  }
})();
