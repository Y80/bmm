import { ButtonProps, NavbarProps } from '@heroui/react'

export const IconButtonProps = {
  className: 'text-xl',
  isIconOnly: true,
} satisfies ButtonProps

export const NavBarProps = {
  maxWidth: 'full',
  className:
    'fixed border-b border-slate-200/55 bg-white/28 backdrop-blur-xl dark:border-neutral-800 dark:bg-[#101010] dark:backdrop-filter-none',
  isBlurred: true,
  isBordered: false,
} satisfies NavbarProps

export const TagPickerBox = {
  SCROLLER_ROLE: 'tag-picker-scroller',
  ONLY_MAIN: 'tag-picker-only-main-tags',
  TOP: 'tag-picker-last-scrollTop',
  getOnlyMain: () => localStorage.getItem(TagPickerBox.ONLY_MAIN) === 'true',
  setOnlyMain: (onlyMain: boolean) => {
    localStorage.setItem(TagPickerBox.ONLY_MAIN, onlyMain.toString())
  },
  getScrollTop: () => Number(localStorage.getItem(TagPickerBox.TOP) || 0),
  saveScrollTop: () => {
    const scroller = Array.from(document.querySelectorAll(`div[role="${TagPickerBox.SCROLLER_ROLE}"]`))
      .find((element) => element.getClientRects().length > 0)
    localStorage.setItem(TagPickerBox.TOP, (scroller?.scrollTop || 0).toString())
  },
}
