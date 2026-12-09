import type { ComponentPropsWithoutRef } from "react";
import { estilosReembolso } from "./reembolso-ui.styles";

export function ReembolsoTextArea({
  label,
  ...props
}: ComponentPropsWithoutRef<"textarea"> & { label: string }) {
  return (
    <label className="block space-y-1">
      <span className={estilosReembolso.rotulo}>{label}</span>
      <textarea {...props} className={estilosReembolso.areaTexto} />
    </label>
  );
}
