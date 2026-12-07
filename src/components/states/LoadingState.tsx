interface LoadingStateProps {
  label?: string;
}

export function LoadingState({ label = 'Loading…' }: LoadingStateProps) {
  return <p className="text-center py-10 text-muted-foreground">{label}</p>;
}
