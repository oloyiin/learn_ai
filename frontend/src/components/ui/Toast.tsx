type ToastProps = {
  message: string;
};

export function Toast({ message }: ToastProps) {
  return <div className="app-toast">{message}</div>;
}
