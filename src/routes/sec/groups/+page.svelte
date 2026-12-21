<script lang="ts">
	import { dndzone, type DndEvent, type DndZoneAttributes } from 'svelte-dnd-action';
	import { flip } from 'svelte/animate';
	import { fromAction } from 'svelte/attachments';
	import { iconImages } from '$lib/data/markerIcons';
	import { updateGroup } from '$lib/functions/groupsManagementFunctions.js';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { IconGroup, ServerResponse } from '$lib/types/admin';

	let { data } = $props();
	let items: IconGroup[] = $state([]);
	let iconIdImageName = $derived(data.iconIdImageName);
	$effect(() => {
		items = data.items;
	});

	let successDialog: HTMLDialogElement;
	let loadingDialog: HTMLDialogElement;
	let errorDialog: HTMLDialogElement;
	let errors: ServerResponse[] = $state([]);

	const flipDurationMs = 200;

	function recountItemPosition(items: IconGroup[]) {
		for (let i = 0; i < items.length; i++) {
			items[i].position = i + 1;
		}
	}
	function handleSort(e: CustomEvent<DndEvent<IconGroup>>) {
		items = e.detail.items;
		recountItemPosition(items);
	}

	const sortEvents: DndZoneAttributes<IconGroup> = {
		onconsider: handleSort,
		onfinalize: handleSort
	};

	async function saveChanges() {
		loadingDialog.showModal();
		recountItemPosition(items);
		for (const item of items) {
			const response = await updateGroup(item.id, item.display_name, item.image, item.position);
			if (response.code !== '200' && response.code !== '201') {
				errors.push(response);
			}
		}
		errors = errors;
		loadingDialog.close();
		if (errors.length > 0) {
			errorDialog.showModal();
		} else {
			successDialog.showModal();
		}
	}

	function cancelChanges() {
		goto(resolve('/sec'), { replaceState: true });
	}
</script>

<dialog bind:this={loadingDialog} id="loading-dialog" class="modal">
	<div class="modal-box flex justify-center">
		<span class="loading loading-dots loading-lg text-info"></span>
	</div>
</dialog>

<dialog bind:this={successDialog} id="success-dialog" class="modal">
	<div class="modal-box">
		<p class="font-bold text-lg text-success">Hotovo!</p>
		<p class="text-lg py-4">Skupiny úspěšně upraveny</p>
		<p class="font-bold text-lg text-warning">Změny se projeví až po pěti minutách!</p>
		<button
			onclick={() => {
				successDialog.close();
				goto(resolve('/sec'), { replaceState: true });
			}}
			class="modal-action btn btn-info"
		>
			Ok
		</button>
	</div>
</dialog>

<dialog bind:this={errorDialog} id="error-dialog" class="modal">
	<div class="modal-box">
		<p class="font-bold text-lg text-error">Došlo k chybě!</p>
		<ul>
			{#each errors as error}
				<li class="text-error">
					<span class="font-bold">{error.code}</span> - <span>{error.message}</span>
				</li>
			{/each}
		</ul>
		<button
			onclick={() => {
				errorDialog.close();
				goto(resolve('/sec'), { replaceState: true });
			}}
			class="modal-action btn btn-info"
		>
			Ok
		</button>
	</div>
</dialog>

<div class="space-y-5">
	<div class="px-5">
		<a class="link-secondary link text-xl" href="/sec">Zpět</a>
	</div>
	<div class="divider"></div>
	<div class="overflow-x-auto px-5">
		<h2 class="text-xl">Skupiny značek</h2>
		<table class="table table-sm md:table-md table-pin-rows">
			<thead>
				<tr class="text-md md:text-xl">
					<th>Název skupiny</th>
					<th>Ikona skupiny</th>
					<th>Pozice skupiny v pořadí</th>
				</tr>
			</thead>
			<tbody
				{@attach fromAction(dndzone, () => ({ items, flipDurationMs }))}
				{...sortEvents}
				class="w-full text-md md:text-xl"
			>
				{#each items as item (item.id)}
					<tr
						animate:flip={{ duration: flipDurationMs }}
						class="h-25 w-full mx-1 my-1 px-5 py-5 select-none text-md md:text-xl"
					>
						<td class="text-md md:text-xl">
							<input
								type="text"
								bind:value={item.display_name}
								maxlength="50"
								class="input input-bordered"
							/>
						</td>
						<td class="text-md md:text-xl">
							<select
								id="icon"
								bind:value={item.image}
								class="select select-bordered w-full max-w-xs"
							>
								{#each iconIdImageName as icon}
									<option value={icon.id}>{icon.display_name} </option>{/each}
							</select>
							<img
								src={iconImages[item.image]}
								alt={item.display_name}
								class="bg-white px-1 py-1"
							/>
						</td>
						<td class="text-md md:text-xl">{item.position}</td>
					</tr>
				{/each}
			</tbody>
			<tfoot>
				<tr>
					<td colspan="2">
						<button onclick={saveChanges} class="btn btn-success">Uložit změny</button>
					</td><td colspan="2">
						<button onclick={cancelChanges} class="btn btn-error">Zrušit změny</button>
					</td>
				</tr>
			</tfoot>
		</table>
	</div>
</div>
