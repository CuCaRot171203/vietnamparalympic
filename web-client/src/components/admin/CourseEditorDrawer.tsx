"use client";

import type { ReactNode } from "react";
import { Drawer } from "antd";

interface CourseEditorDrawerProps {
  open: boolean;
  title: ReactNode;
  onClose: () => void;
  busy?: boolean;
  nested?: boolean;
  footer: ReactNode;
  children: ReactNode;
}

export function CourseEditorDrawer({
  open,
  title,
  onClose,
  busy = false,
  nested = false,
  footer,
  children,
}: CourseEditorDrawerProps) {
  return (
    <Drawer
      title={title}
      placement="right"
      size={nested ? "min(100vw, 760px)" : "min(100vw, 960px)"}
      // Keep existing Radix confirmations (z-50) above both editor layers.
      zIndex={nested ? 45 : 40}
      open={open}
      onClose={() => {
        if (!busy) onClose();
      }}
      mask={{ closable: !busy }}
      keyboard={!busy}
      closable={!busy}
      styles={{
        body: { padding: 0, display: "flex", flexDirection: "column", overflow: "hidden" },
      }}
      footer={<div className="flex flex-wrap justify-end gap-3">{footer}</div>}
    >
      {children}
    </Drawer>
  );
}
