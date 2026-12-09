export const estilosReembolso = {
  pagina: [
    "[&_input:not([type=file])]:rounded-xl [&_select]:rounded-xl",
    "[&_input[readonly]]:bg-slate-50",
    "[&_dialog[open]]:flex [&_dialog[open]]:flex-col [&_dialog[open]]:overflow-hidden",
    "[&_dialog>div:first-child]:shrink-0 [&_dialog>div:first-child]:bg-linear-to-r [&_dialog>div:first-child]:from-primary/8 [&_dialog>div:first-child]:via-white [&_dialog>div:first-child]:to-third/10",
    "[&_dialog>div:first-child]:px-4 [&_dialog>div:first-child]:py-5 sm:[&_dialog>div:first-child]:px-6",
    "[&_dialog>div:nth-child(2)]:min-h-0 [&_dialog>div:nth-child(2)]:overflow-y-auto [&_dialog>div:nth-child(2)]:px-4 sm:[&_dialog>div:nth-child(2)]:px-6",
    "[&_dialog>div:nth-child(3)]:shrink-0 [&_dialog>div:nth-child(3)]:px-4 sm:[&_dialog>div:nth-child(3)]:px-6",
    "[&_nav[aria-label=Paginação]]:flex-wrap",
  ].join(" "),
  rotulo: "block text-xs font-semibold text-slate-600",
  areaTexto:
    "block w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 disabled:opacity-60",
  arquivoSelecionado:
    "flex min-h-11 min-w-0 items-center wrap-anywhere rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-700",
};
