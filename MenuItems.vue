<script setup>
import {
  DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuPortal,
  DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger,
} from "reka-ui";
import { vMenuLabel } from "./menu-label.js";

// One panel. Items are a flat list; `{ type: "separator" }` draws a divider.
defineProps({
  items: Array,
  label: String, // top-level panel only
  sub: Boolean,
  portal: null, // element to teleport into, or false to render in place
  content: Object, // positioning props and event handlers for the panel
  contentClass: String,
  glyphs: Boolean, // reserve a leading glyph slot, filled from item.glyph
});
</script>

<template>
  <DropdownMenuPortal :to="portal || 'body'" :disabled="!portal">
    <component :is="sub ? DropdownMenuSubContent : DropdownMenuContent" v-bind="content" :class="contentClass">
      <span v-if="label && !sub" v-menu-label="label" hidden></span>
      <DropdownMenuGroup>
        <template v-for="(item, index) in items" :key="index">
          <DropdownMenuSeparator v-if="item.type === 'separator'" />
          <DropdownMenuSub v-else-if="item.children?.length">
            <DropdownMenuSubTrigger
              as="button" type="button" data-slot="item" :class="item.class"
              :disabled="item.disabled" :text-value="item.label"
            >
              <span v-if="glyphs" class="phone-row-menu-glyph" aria-hidden="true" v-html="item.glyph"></span><span data-slot="itemLabel">{{ item.label }}</span><span data-slot="itemTrailing"></span>
            </DropdownMenuSubTrigger>
            <MenuItems
              sub :items="item.children" :portal="portal" :glyphs="glyphs" :content-class="contentClass"
              :content="{ align: 'start', alignOffset: -4, sideOffset: 3 }"
            />
          </DropdownMenuSub>
          <DropdownMenuCheckboxItem
            v-else-if="item.type === 'checkbox'"
            data-slot="item" :class="item.class" :model-value="item.checked"
            :disabled="item.disabled" :text-value="item.label" @select="item.onSelect"
          >
            <span v-if="glyphs" class="phone-row-menu-glyph" aria-hidden="true" v-html="item.glyph"></span><span data-slot="itemLabel">{{ item.label }}</span><span data-slot="itemTrailing"></span>
          </DropdownMenuCheckboxItem>
          <DropdownMenuItem
            v-else
            as="button" type="button" data-slot="item" :class="item.class"
            :disabled="item.disabled" :text-value="item.label" @select="item.onSelect"
          >
            <span v-if="glyphs" class="phone-row-menu-glyph" aria-hidden="true" v-html="item.glyph"></span><span data-slot="itemLabel">{{ item.label }}</span><span data-slot="itemTrailing"></span>
          </DropdownMenuItem>
        </template>
      </DropdownMenuGroup>
    </component>
  </DropdownMenuPortal>
</template>
