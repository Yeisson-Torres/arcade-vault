interface LoadErrorProps {
  onRetry: () => void;
}

/** Fallo al leer datos del Vault, con reintento. */
export function LoadError({ onRetry }: LoadErrorProps) {
  return (
    <div className="vault-status pixel error" role="alert">
      <p>&gt; SIN CONEXIÓN CON EL VAULT.</p>
      <button type="button" className="btn" onClick={onRetry}>
        REINTENTAR
      </button>
    </div>
  );
}
