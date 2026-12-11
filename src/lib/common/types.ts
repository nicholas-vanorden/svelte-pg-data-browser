interface ICustomer {
    customerid: string,
    display_name: string,
    city: string,
    state: string,
    zip: string
}
interface ICustomerDetails {
    customer: ICustomer,
    delivery_address: string,
    accountServices: IAccount[]
}
interface IAccount {
    customerid: string,
    display_name: string,
    accountid: string,
    service_number: string,
    service_type: string,
    internal_service_type: string
}
interface IPayment {
    amount: number,
    description: string,
    journal: string,
    period: string,
    user: string,
    date: Date,
    invoice: IInvoice | null
}
interface IInvoice {
    fileid: string,
    file: string,
    billDate: Date
}
interface IAccountInvoice {
    fileid: string,
    file: string,
    billDate: Date,
    period: string,
    amountPaid: number,
    paymentCount: number,
    hasPdf: boolean
}
/** Amounts summed from cc_prior_years. retired = allocated - unretired. */
interface ICapitalCreditAmounts {
    patronage: number,
    allocated: number,
    retired: number,
    discounted: number,
    unretired: number
}
interface ICapitalCreditAllocationType extends ICapitalCreditAmounts {
    patronageType: string
}
interface ICapitalCreditAllocationYear extends ICapitalCreditAmounts {
    year: number,
    byType: ICapitalCreditAllocationType[]
}
interface ICapitalCreditTransaction {
    postDate: string | null,        // YYYY-MM-DD
    period: string | null,          // YYYYMM
    year: string | null,            // allocation year; null for conversion rows (year 0)
    type: string,                   // P, S, A, U, D, N, C
    typeLabel: string,
    patronageType: string | null,
    allocationType: string | null,
    amount: number,
    journal: string | null,
    set: string | null,
    reference: string | null
}
interface ICapitalCreditMembership {
    membershipid: string,
    name: string,
    membershipDate: string | null,  // YYYY-MM-DD
    inactiveDate: string | null,
    estateRetireDate: string | null,
    goodStanding: boolean | null,
    nonissuedAmount: number,
    unclaimedRetiredAmount: number,
    totals: ICapitalCreditAmounts,
    allocations: ICapitalCreditAllocationYear[],
    transactions: ICapitalCreditTransaction[]
}
interface ValidationError {
    error: string
}

export type {ICustomer, ICustomerDetails, IAccount, IPayment, IInvoice, IAccountInvoice, ICapitalCreditAmounts, ICapitalCreditAllocationType, ICapitalCreditAllocationYear, ICapitalCreditTransaction, ICapitalCreditMembership, ValidationError}