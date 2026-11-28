'use client'

import SignOutDialog from '@/components/SignOutDialog'
import { IconNames, PageRoutes } from '@cfg'
import { Avatar, Button, FreeSoloPopover, Menu, MenuItem, cn } from '@heroui/react'
import { useTheme } from 'next-themes'
import { useEffect, useId, useRef, useState, type PointerEvent, type RefObject } from 'react'

const themeOptions = [
  { key: 'light', label: '浅色', icon: IconNames.Tabler.SUN },
  { key: 'dark', label: '深色', icon: IconNames.Tabler.MOON_STARS },
  { key: 'system', label: '跟随系统', icon: IconNames.Tabler.DEVICE_DESKTOP },
]
const ACCOUNT_MENU_SURFACE = 'border-divider/60 bg-content1 rounded-large shadow-medium border px-2.5 py-1'

interface CmsAccountMenuProps {
  name: string
  image?: string | null
  iconOnly?: boolean
  onAction?: () => void
}

export default function CmsAccountMenu({ name, image, iconOnly, onAction }: CmsAccountMenuProps) {
  const { theme, setTheme } = useTheme()
  const [openedBy, setOpenedBy] = useState<'hover' | 'press' | null>(null)
  const [themeMenuMode, setThemeMenuMode] = useState<'hover' | 'keyboard' | 'touch' | null>(null)
  const [isSignOutOpen, setIsSignOutOpen] = useState(false)
  const menuId = useId()
  const themeMenuId = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const themeCloseTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => {
    clearTimeout(closeTimer.current)
    clearTimeout(themeCloseTimer.current)
  }, [])
  useEffect(() => {
    if (openedBy !== 'hover') return

    function handleEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setOpenedBy(null)
      setThemeMenuMode(null)
    }

    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [openedBy])

  function handlePointerEnter(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || isSignOutOpen) return
    clearTimeout(closeTimer.current)
    setOpenedBy((value) => value ?? 'hover')
  }

  function handlePointerLeave(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || openedBy !== 'hover') return
    clearTimeout(closeTimer.current)
    // Allow the pointer to cross the gap between the trigger and the portalled menu.
    closeTimer.current = setTimeout(() => {
      closeMenu()
    }, 180)
  }

  function closeMenu() {
    clearTimeout(closeTimer.current)
    clearTimeout(themeCloseTimer.current)
    setOpenedBy(null)
    setThemeMenuMode(null)
  }

  function openThemeMenuFromKeyboard() {
    clearTimeout(closeTimer.current)
    clearTimeout(themeCloseTimer.current)
    setOpenedBy('press')
    setThemeMenuMode('keyboard')
  }

  function closeHoveredThemeMenu() {
    clearTimeout(themeCloseTimer.current)
    // Keep the submenu open while crossing from its trigger to the adjacent panel.
    themeCloseTimer.current = setTimeout(() => {
      setThemeMenuMode((mode) => mode === 'hover' ? null : mode)
    }, 180)
  }

  return (
    <>
      <Button
        ref={triggerRef}
        variant="light"
        color="default"
        aria-label={`${name}，账户菜单`}
        aria-haspopup="menu"
        aria-expanded={openedBy !== null}
        aria-controls={openedBy ? menuId : undefined}
        isIconOnly={iconOnly}
        className={cn('h-12 min-w-0 flex-1', iconOnly ? 'justify-center px-0' : 'justify-start gap-2 px-2')}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onPress={(event) => {
          if (openedBy === 'press') closeMenu()
          else {
            clearTimeout(closeTimer.current)
            setOpenedBy('press')
            setThemeMenuMode(event.pointerType === 'touch' || event.pointerType === 'pen' ? 'touch' : null)
          }
        }}
      >
        <Avatar size="sm" src={image || undefined} name={name} showFallback className="shrink-0" />
        {!iconOnly && (
          <>
            <span className="min-w-0 flex-1 truncate text-left font-medium">{name}</span>
            <span className={cn(IconNames.Tabler.CHEVRON_DOWN, 'text-default-500 shrink-0 rotate-180 text-base')} aria-hidden="true" />
          </>
        )}
      </Button>
      {openedBy && (
        <FreeSoloPopover
          isOpen
          onClose={closeMenu}
          triggerRef={triggerRef as RefObject<HTMLButtonElement>}
          placement="top-start"
          classNames={{ content: ACCOUNT_MENU_SURFACE }}
          disableAnimation
          disableDialogFocus
          shouldBlockScroll={false}
          onPointerEnter={handlePointerEnter}
          onPointerLeave={handlePointerLeave}
          onKeyDownCapture={(event) => {
            const themeTrigger = document.getElementById(menuId)?.querySelector<HTMLElement>('[data-key="theme"]')
            if (themeMenuMode && (event.key === 'Escape' || event.key === 'ArrowLeft')) {
              event.preventDefault()
              event.stopPropagation()
              setThemeMenuMode(null)
              themeTrigger?.focus()
            } else if (event.key === 'ArrowRight' && themeTrigger === event.target) {
              event.preventDefault()
              event.stopPropagation()
              openThemeMenuFromKeyboard()
            }
          }}
        >
          <div className="relative">
            <Menu
              key={openedBy}
              menuProps={{ id: menuId, 'aria-label': '账户操作' }}
              autoFocus={openedBy === 'press' ? 'first' : false}
              className="min-w-40"
              onAction={(key) => {
                if (key === 'theme') return
                closeMenu()
                if (key === 'sign-out') {
                  triggerRef.current?.focus({ preventScroll: true })
                  setIsSignOutOpen(true)
                } else {
                  onAction?.()
                }
              }}
            >
              <MenuItem key="profile" href={PageRoutes.User.SETTINGS} startContent={<span className={IconNames.Tabler.USER} aria-hidden="true" />}>
                个人资料
              </MenuItem>
              <MenuItem
                key="theme"
                aria-haspopup="menu"
                aria-expanded={themeMenuMode !== null}
                aria-controls={themeMenuMode ? themeMenuId : undefined}
                className={themeMenuMode ? 'bg-default text-default-foreground' : undefined}
                closeOnSelect={false}
                onHoverStart={() => {
                  clearTimeout(themeCloseTimer.current)
                  setThemeMenuMode((mode) => mode ?? 'hover')
                }}
                onHoverEnd={closeHoveredThemeMenu}
                startContent={<span className={IconNames.Tabler.SUN} aria-hidden="true" />}
                endContent={<span className={cn(IconNames.Tabler.CHEVRON_DOWN, '-rotate-90 max-[389px]:rotate-180')} aria-hidden="true" />}
              >
                主题
              </MenuItem>
              <MenuItem
                key="sign-out"
                color="danger"
                startContent={<span className={IconNames.Tabler.LOGOUT} aria-hidden="true" />}
              >
                退出登录
              </MenuItem>
            </Menu>
            {themeMenuMode && (
              <div
                className="absolute top-0 left-full pl-4 max-[389px]:bottom-full max-[389px]:left-0 max-[389px]:top-auto max-[389px]:pb-2 max-[389px]:pl-0"
                onPointerEnter={() => clearTimeout(themeCloseTimer.current)}
                onPointerLeave={closeHoveredThemeMenu}
              >
                <div className={ACCOUNT_MENU_SURFACE}>
                  <Menu
                    key={themeMenuMode === 'keyboard' ? 'keyboard' : 'pointer'}
                    menuProps={{ id: themeMenuId, 'aria-label': '切换主题' }}
                    autoFocus={themeMenuMode === 'keyboard' ? 'first' : false}
                    className="min-w-40"
                    selectionMode="single"
                    disallowEmptySelection
                    selectedKeys={[theme ?? 'system']}
                    onAction={(key) => {
                      setTheme(String(key))
                      closeMenu()
                    }}
                  >
                    {themeOptions.map((option) => (
                      <MenuItem key={option.key} startContent={<span className={option.icon} aria-hidden="true" />}>
                        {option.label}
                      </MenuItem>
                    ))}
                  </Menu>
                </div>
              </div>
            )}
          </div>
        </FreeSoloPopover>
      )}
      {isSignOutOpen && <SignOutDialog onClose={() => setIsSignOutOpen(false)} />}
    </>
  )
}
