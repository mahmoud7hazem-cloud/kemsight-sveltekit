<script lang="ts">
	let { size = 72 }: { size?: number } = $props();
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 72 72"
	fill="none"
	xmlns="http://www.w3.org/2000/svg"
	aria-hidden="true"
>
	<rect width="72" height="72" rx="10" fill="#143F3C" />
	<rect x="4" y="4" width="64" height="64" rx="7" stroke="#BC9758" stroke-width="1.5" />
	<path
		d="M16 36C21.5 26.5 29.2 22 36 22C42.8 22 50.5 26.5 56 36C50.5 45.5 42.8 50 36 50C29.2 50 21.5 45.5 16 36Z"
		stroke="#BC9758"
		stroke-width="2.2"
		stroke-linejoin="round"
	/>
	<circle cx="36" cy="36" r="7.5" fill="#1C5953" stroke="#BC9758" stroke-width="2" />
	<circle cx="36" cy="36" r="3" fill="#FFFCF5" />
	<path d="M22 25L15 21" stroke="#BC9758" stroke-width="1.8" stroke-linecap="round" />
	<path d="M50 25L57 21" stroke="#BC9758" stroke-width="1.8" stroke-linecap="round" />
	<path d="M36 50V57" stroke="#BC9758" stroke-width="1.8" stroke-linecap="round" />
</svg>
