'use client'

import { Card, CardBody } from '@heroui/react'
import { usePathname } from 'next/navigation'
import { PropsWithChildren, ReactNode } from 'react'
import { AdminSurfaceCard } from './AdminPageShell'

interface ListPageLayoutProps extends PropsWithChildren {
  title?: string
  surfaceExtra?: ReactNode
  bodyClassName?: string
  className?: string
  titleActions?: ReactNode
}

export default function ListPageLayout(props: ListPageLayoutProps) {
  const pathname = usePathname()
  const pageName = pathname.includes('/bookmark')
    ? '书签'
    : pathname.includes('/tag')
      ? '标签'
      : '用户'
  const isCmsSpace = pathname.startsWith('/admin') || pathname.startsWith('/user')
  const title = props.title || `${pageName}列表`

  if (!isCmsSpace) {
    return (
      <div className="mx-auto w-full max-w-5xl py-16">
        <h1 className="mb-16 text-center text-3xl">{pageName}列表</h1>
        {props.children}
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <Card shadow="none" className="border-divider/60 bg-content1 border">
        <CardBody className="flex-row flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-6 sm:py-4">
          <h1 className="text-foreground text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
          {props.titleActions && <div className="flex flex-wrap items-center gap-2">{props.titleActions}</div>}
        </CardBody>
      </Card>

      <AdminSurfaceCard
        extra={props.surfaceExtra}
        className={props.className}
        bodyClassName={props.bodyClassName || 'p-4 sm:p-5'}
      >
        {props.children}
      </AdminSurfaceCard>
    </div>
  )
}
