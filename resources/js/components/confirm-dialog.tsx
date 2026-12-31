import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';

type ConfirmDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
    confirmLabel?: string;
    cancelLabel?: string;
    variant?: 'default' | 'destructive';
    processing?: boolean;
    requireText?: string;
    requireTextLabel?: string;
    onConfirm: () => void;
};

export function ConfirmDialog({
    open,
    onOpenChange,
    title,
    description,
    confirmLabel = 'Konfirmasi',
    cancelLabel = 'Batal',
    variant = 'default',
    processing = false,
    requireText,
    requireTextLabel,
    onConfirm,
}: ConfirmDialogProps) {
    const [typedValue, setTypedValue] = useState('');

    useEffect(() => {
        if (!open) {
            setTypedValue('');
        }
    }, [open]);

    const isConfirmDisabled =
        processing || (requireText !== undefined && typedValue !== requireText);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>

                {requireText !== undefined && (
                    <div className="grid gap-2 py-1">
                        <Label htmlFor="confirm-dialog-input">
                            {requireTextLabel ?? (
                                <>
                                    Ketik{' '}
                                    <span className="font-semibold text-foreground">
                                        {requireText}
                                    </span>{' '}
                                    untuk konfirmasi
                                </>
                            )}
                        </Label>
                        <Input
                            id="confirm-dialog-input"
                            value={typedValue}
                            onChange={(event) =>
                                setTypedValue(event.target.value)
                            }
                            placeholder={requireText}
                            autoComplete="off"
                        />
                    </div>
                )}

                <DialogFooter>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                        disabled={processing}
                    >
                        {cancelLabel}
                    </Button>
                    <Button
                        type="button"
                        variant={
                            variant === 'destructive'
                                ? 'destructive'
                                : 'default'
                        }
                        onClick={onConfirm}
                        disabled={isConfirmDisabled}
                    >
                        {processing && <Spinner />}
                        {confirmLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
