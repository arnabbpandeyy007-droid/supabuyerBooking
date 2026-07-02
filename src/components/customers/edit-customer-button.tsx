"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Pencil } from "lucide-react"
import { EditCustomerDialog } from "./edit-customer-dialog"

type Customer = {
  id: string
  firstName: string
  lastName: string
  email: string
  phone: string | null
  notes: string | null
  marketingOptIn: boolean
}

export function EditCustomerButton({ customer }: { customer: Customer }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setOpen(true)}>
        <Pencil className="w-3.5 h-3.5" />
      </Button>
      <EditCustomerDialog customer={customer} open={open} onOpenChange={setOpen} />
    </>
  )
}
