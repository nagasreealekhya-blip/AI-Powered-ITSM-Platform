import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const alertVariants = cva(
  "relative w-full rounded-lg border p-4 [&>svg+div]:translate-y-[-3px] [&>svg]:absolute [&>svg]:left-4 [&>svg]:top-4 [&>svg]:text-current [&>svg+div]:pl-7",
  {
    variants: {
      variant: {
        info: "border-blue-500/50 text-blue-900 ring-1 ring-blue-500/10 bg-blue-50",
        success:
          "border-green-500/50 text-green-900 ring-1 ring-green-500/10 bg-green-50",
        warning:
          "border-yellow-500/50 text-yellow-900 ring-1 ring-yellow-500/10 bg-yellow-50",
        error:
          "border-red-500/50 text-red-900 ring-1 ring-red-500/10 bg-red-50",
      },
    },
  },
);

interface AlertProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {
  title?: string;
  description?: string;
}

const Alert = React.forwardRef<HTMLDivElement, AlertProps>(
  ({ className, variant, title, description, ...props }, ref) => {
    return (
      <div
        ref={ref}
        role="alert"
        className={cn(alertVariants({ variant }), className)}
        {...props}
      >
        {title && <h3 className="font-semibold">{title}</h3>}
        {description && <p className="text-sm">{description}</p>}
      </div>
    );
  },
);
Alert.displayName = "Alert";

export { Alert };
