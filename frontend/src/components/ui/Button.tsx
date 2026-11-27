import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/utilities/cn';
const styles = cva(
  'button focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0c7665]',
  {
    variants: {
      variant: {
        primary: 'button-primary',
        secondary: 'button-secondary',
        ghost: 'button-ghost',
      },
    },
    defaultVariants: { variant: 'primary' },
  },
);
type Props = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof styles> & { asChild?: boolean };
export function Button({
  asChild = false,
  variant,
  className,
  ...props
}: Props) {
  const Component = asChild ? Slot : 'button';
  return (
    <Component className={cn(styles({ variant }), className)} {...props} />
  );
}
