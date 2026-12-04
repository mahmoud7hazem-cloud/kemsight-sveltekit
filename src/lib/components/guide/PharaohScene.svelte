<script lang="ts">
	import { onMount } from 'svelte';
	import type * as THREE from 'three';
	import { staticAsset } from '#lib/paths';
	import { seededRandom, stoneCells, WALL_HEIGHT, WALL_WIDTH, WALL_Y } from './stoneWall';

	export type PharaohPose = 'idle' | 'thinking' | 'speaking';
	export type PharaohPhase = 'loading' | 'breaking' | 'awake';

	interface Props {
		reducedMotion?: boolean;
		paused?: boolean;
		phase: PharaohPhase;
		pose?: PharaohPose;
		onReady: () => void;
		onFailure: () => void;
	}

	let {
		reducedMotion = false,
		paused = false,
		phase,
		pose = 'idle',
		onReady,
		onFailure
	}: Props = $props();

	let host: HTMLDivElement | undefined = $state();
	let sceneState = $derived({ reducedMotion, paused, phase, pose });
	let wake: () => void = () => {};

	$effect(() => {
		sceneState;
		wake();
	});

	type ThreeModule = typeof THREE;

	function ease(THREEModule: ThreeModule, value: number): number {
		const t = THREEModule.MathUtils.clamp(value, 0, 1);
		return t * t * (3 - 2 * t);
	}

	function createSandstoneTexture(THREEModule: ThreeModule): THREE.CanvasTexture {
		const canvas = document.createElement('canvas');
		canvas.width = 512;
		canvas.height = 512;
		const ctx = canvas.getContext('2d');
		if (ctx) {
			ctx.fillStyle = '#d1ba90';
			ctx.fillRect(0, 0, 512, 512);
			const random = seededRandom(912);
			for (let i = 0; i < 12000; i++) {
				ctx.fillStyle = i % 3 ? '#826c4920' : '#fff0ce30';
				ctx.fillRect(random() * 512, random() * 512, random() * 2 + 0.5, random() * 2 + 0.5);
			}
			ctx.strokeStyle = '#796e50';
			ctx.fillStyle = '#796e50';
			ctx.lineWidth = 7;
			ctx.lineCap = 'round';
			ctx.lineJoin = 'round';
			ctx.beginPath();
			ctx.moveTo(132, 252);
			ctx.quadraticCurveTo(256, 132, 380, 252);
			ctx.quadraticCurveTo(256, 362, 132, 252);
			ctx.stroke();
			ctx.beginPath();
			ctx.moveTo(145, 186);
			ctx.quadraticCurveTo(256, 115, 367, 179);
			ctx.moveTo(209, 301);
			ctx.lineTo(205, 374);
			ctx.moveTo(256, 308);
			ctx.bezierCurveTo(280, 407, 350, 390, 326, 350);
			ctx.stroke();
			ctx.beginPath();
			ctx.arc(256, 250, 27, 0, Math.PI * 2);
			ctx.fill();
		}
		const texture = new THREEModule.CanvasTexture(canvas);
		texture.colorSpace = THREEModule.SRGBColorSpace;
		texture.anisotropy = 2;
		return texture;
	}

	function createSoftSpotTexture(THREEModule: ThreeModule): THREE.CanvasTexture {
		const canvas = document.createElement('canvas');
		canvas.width = 64;
		canvas.height = 64;
		const ctx = canvas.getContext('2d');
		if (ctx) {
			const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
			gradient.addColorStop(0, '#ffffff');
			gradient.addColorStop(1, '#ffffff00');
			ctx.fillStyle = gradient;
			ctx.fillRect(0, 0, 64, 64);
		}
		return new THREEModule.CanvasTexture(canvas);
	}

	function releaseResources(THREEModule: ThreeModule, root: THREE.Object3D): void {
		const geometries = new Set<THREE.BufferGeometry>();
		const materials = new Set<THREE.Material>();
		const textures = new Set<THREE.Texture>();

		root.traverse((object) => {
			if (
				!(
					object instanceof THREEModule.Mesh ||
					object instanceof THREEModule.Points ||
					object instanceof THREEModule.Sprite
				)
			) {
				return;
			}
			if ('geometry' in object && object.geometry) {
				geometries.add(object.geometry);
			}
			const list = Array.isArray(object.material) ? object.material : [object.material];
			for (const material of list) {
				if (!material) continue;
				materials.add(material);
				for (const value of Object.values(material)) {
					if (value instanceof THREEModule.Texture) {
						textures.add(value);
					}
				}
			}
			if (object instanceof THREEModule.SkinnedMesh) {
				object.skeleton.dispose();
			}
		});

		geometries.forEach((geometry) => geometry.dispose());
		materials.forEach((material) => material.dispose());
		textures.forEach((texture) => {
			texture.dispose();
			if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap) {
				texture.image.close();
			}
		});
	}

	onMount(() => {
		const element = host;
		if (!element) {
			onFailure();
			return;
		}
		const el = element;

		let disposed = false;
		let cleanup: (() => void) | undefined;

		async function init(): Promise<void> {
			let THREEModule: ThreeModule;
			let GLTFLoaderCtor: typeof import('three/addons/loaders/GLTFLoader.js').GLTFLoader;
			let DRACOLoaderCtor: typeof import('three/addons/loaders/DRACOLoader.js').DRACOLoader;
			let RoomEnvironmentCtor: typeof import('three/addons/environments/RoomEnvironment.js').RoomEnvironment;

			try {
				const [threeMod, gltfMod, dracoMod, roomMod] = await Promise.all([
					import('three'),
					import('three/addons/loaders/GLTFLoader.js'),
					import('three/addons/loaders/DRACOLoader.js'),
					import('three/addons/environments/RoomEnvironment.js')
				]);
				THREEModule = threeMod;
				GLTFLoaderCtor = gltfMod.GLTFLoader;
				DRACOLoaderCtor = dracoMod.DRACOLoader;
				RoomEnvironmentCtor = roomMod.RoomEnvironment;
			} catch {
				if (!disposed) onFailure();
				return;
			}

			if (disposed) return;

			let renderer: THREE.WebGLRenderer;
			try {
				renderer = new THREEModule.WebGLRenderer({
					alpha: true,
					antialias: true,
					powerPreference: 'low-power'
				});
			} catch {
				if (!disposed) onFailure();
				return;
			}

			renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
			renderer.setClearColor(0, 0);
			renderer.outputColorSpace = THREEModule.SRGBColorSpace;
			renderer.toneMapping = THREEModule.ACESFilmicToneMapping;
			renderer.toneMappingExposure = 1.08;
			renderer.localClippingEnabled = true;
			el.append(renderer.domElement);

			const scene = new THREEModule.Scene();
			const camera = new THREEModule.OrthographicCamera(-0.6, 0.6, 0.675, -0.675, 0.1, 15);
			camera.position.set(0, 0.035, 3);
			camera.lookAt(0, 0, 0);

			scene.add(new THREEModule.HemisphereLight(0xfff2d7, 0x1b4d47, 1.2));
			const key = new THREEModule.DirectionalLight(0xffe8bd, 2.6);
			key.position.set(-2, 3, 4);
			scene.add(key);

			const fill = new THREEModule.DirectionalLight(0xa8e5dc, 1);
			fill.position.set(2, 1, 3);
			scene.add(fill);

			const pmrem = new THREEModule.PMREMGenerator(renderer);
			const room = new RoomEnvironmentCtor();
			const environment = pmrem.fromScene(room, 0.06);
			scene.environment = environment.texture;
			room.dispose();
			pmrem.dispose();

			const rock = new THREEModule.MeshStandardMaterial({
				map: createSandstoneTexture(THREEModule),
				roughness: 0.96,
				color: 0xfff1d8
			});
			const edge = new THREEModule.MeshStandardMaterial({
				color: 0xa58a60,
				roughness: 1
			});

			const wall = new THREEModule.Group();
			scene.add(wall);
			const random = seededRandom(645);

			const fragments = stoneCells.map((cell) => {
				const [cx, cy] = cell.center;
				const shape = new THREEModule.Shape();
				cell.points.forEach(([x, y], index) => {
					if (index) {
						shape.lineTo(x - cx, y - cy);
					} else {
						shape.moveTo(x - cx, y - cy);
					}
				});
				shape.closePath();

				const geometry = new THREEModule.ExtrudeGeometry(shape, {
					depth: 0.045,
					steps: 1,
					bevelEnabled: true,
					bevelSegments: 1,
					bevelSize: 0.0018,
					bevelThickness: 0.002
				});

				const position = geometry.getAttribute('position');
				const uv = geometry.getAttribute('uv');
				for (let i = 0; i < position.count; i++) {
					uv.setXY(
						i,
						(position.getX(i) + cx) / WALL_WIDTH + 0.5,
						(position.getY(i) + cy) / WALL_HEIGHT + 0.5
					);
				}

				const mesh = new THREEModule.Mesh(geometry, [rock, edge]);
				mesh.position.set(cx, cy + WALL_Y, 0.19);
				wall.add(mesh);

				return {
					mesh,
					cx,
					cy,
					delay: Math.hypot(cx, cy) * 0.2 + random() * 0.025,
					vx: cx * 0.7 + (random() - 0.5) * 0.15,
					vy: 0.14 + random() * 0.24,
					vz: 0.28 + random() * 0.35,
					spin: new THREEModule.Vector3(
						(random() - 0.5) * 5,
						(random() - 0.5) * 5,
						(random() - 0.5) * 4
					)
				};
			});

			const dustGeometry = new THREEModule.BufferGeometry();
			const dustPositions = new Float32Array(48 * 3);
			const dustVelocity = Array.from(
				{ length: 48 },
				() =>
					new THREEModule.Vector3(
						(random() - 0.5) * 0.65,
						random() * 0.3,
						random() * 0.2
					)
			);
			const dustPositionAttr = new THREEModule.BufferAttribute(dustPositions, 3);
			dustGeometry.setAttribute('position', dustPositionAttr);

			const spot = createSoftSpotTexture(THREEModule);
			const dustMaterial = new THREEModule.PointsMaterial({
				map: spot,
				color: 0xc8b28a,
				transparent: true,
				depthWrite: false,
				opacity: 0,
				size: 0.065,
				sizeAttenuation: true
			});
			const dust = new THREEModule.Points(dustGeometry, dustMaterial);
			dust.visible = false;
			scene.add(dust);

			const shadow = new THREEModule.Sprite(
				new THREEModule.SpriteMaterial({
					map: spot,
					color: 0x173f3b,
					transparent: true,
					opacity: 0.18,
					depthWrite: false
				})
			);
			shadow.position.set(0, -0.53, -0.1);
			shadow.scale.set(0.5, 0.075, 1);
			shadow.visible = false;
			scene.add(shadow);

			const ring = new THREEModule.Mesh(
				new THREEModule.RingGeometry(0.043, 0.05, 48),
				new THREEModule.MeshBasicMaterial({
					color: 0x73d8c9,
					transparent: true,
					opacity: 0.6,
					depthWrite: false,
					side: THREEModule.DoubleSide
				})
			);
			ring.rotation.x = -Math.PI / 2;
			ring.position.set(0, -0.53, 0.025);
			ring.visible = false;
			scene.add(ring);

			let failed = false;
			let loaded = false;
			let model: THREE.Group | undefined;
			let mixer: THREE.AnimationMixer | undefined;
			let greeting: THREE.AnimationAction | undefined;
			let idle: THREE.AnimationAction | undefined;
			let greeted = false;
			let raf = 0;
			let last = 0;
			let reveal = 0;
			let previous: PharaohPhase = 'loading';
			let staticDrawn = false;

			const draco = new DRACOLoaderCtor()
				.setDecoderPath(staticAsset('/mascot/draco/'))
				.setWorkerLimit(1);
			const loader = new GLTFLoaderCtor().setDRACOLoader(draco);

			const fail = () => {
				if (disposed || failed) return;
				failed = true;
				cancelAnimationFrame(raf);
				raf = 0;
				onFailure();
			};

			const contextLost = (event: Event) => {
				event.preventDefault();
				fail();
			};
			renderer.domElement.addEventListener('webglcontextlost', contextLost);

			const switchToIdle = () => {
				if (!idle) return;
				idle.reset().setEffectiveWeight(1).play();
				if (greeting) {
					idle.crossFadeFrom(greeting, 0.45, false);
				}
				el.dataset.animation = 'Idle';
			};

			function draw(now: number): void {
				raf = 0;
				if (disposed || failed || document.hidden || !loaded || !model || !mixer) return;
				if (last && now - last < 32) {
					raf = requestAnimationFrame(draw);
					return;
				}
				const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
				last = now;

				const current = sceneState;
				const frozen = current.reducedMotion || current.paused;

				if (current.phase !== previous) {
					if (current.phase === 'breaking') reveal = 0;
					previous = current.phase;
					staticDrawn = false;
				}
				if (current.phase === 'breaking' && !current.reducedMotion) {
					reveal += dt;
				}

				const entering = current.phase === 'breaking' && !current.reducedMotion;
				if (entering) {
					wall.visible = reveal < 1.28;
					for (const fragment of fragments) {
						const t = Math.max(0, reveal - 0.2 - fragment.delay);
						fragment.mesh.position.set(
							fragment.cx + fragment.vx * t,
							fragment.cy + WALL_Y + fragment.vy * t - 1.55 * t * t,
							0.19 + fragment.vz * t
						);
						fragment.mesh.rotation.set(
							fragment.spin.x * t,
							fragment.spin.y * t,
							fragment.spin.z * t
						);
						fragment.mesh.visible = t < 1.05;
					}

					const d = Math.max(0, reveal - 0.22);
					dust.visible = d > 0 && d < 1.2;
					dustMaterial.opacity = 0.28 * Math.sin(Math.min(1, d / 1.2) * Math.PI);
					dustVelocity.forEach((velocity, index) => {
						dustPositions[index * 3] = velocity.x * d;
						dustPositions[index * 3 + 1] = WALL_Y + velocity.y * d - 0.28 * d * d;
						dustPositions[index * 3 + 2] = 0.25 + velocity.z * d;
					});
					dustPositionAttr.needsUpdate = true;

					const arrival = ease(THREEModule, (reveal - 0.34) / 1.06);
					model.visible = reveal > 0.28;
					model.position.set(0, -0.5 - 0.32 * (1 - arrival), -0.14 * (1 - arrival));
					model.rotation.y = -0.09 - 0.12 * (1 - arrival);
					model.scale.setScalar(0.94 + 0.06 * arrival);
					shadow.visible = arrival > 0.35;
					ring.visible = arrival > 0.35;
					shadow.material.opacity = 0.18 * arrival;
					el.dataset.wall = wall.visible ? 'fracturing' : 'clear';
				} else if (current.phase === 'awake' || current.reducedMotion) {
					wall.visible = false;
					dust.visible = false;
					model.visible = true;
					shadow.visible = true;
					ring.visible = true;
					model.position.set(0, -0.5, 0);
					model.rotation.y = -0.09;
					model.scale.setScalar(1);
					el.dataset.wall = 'clear';
				}

				if (!greeted && !frozen && ((entering && reveal >= 1.22) || current.phase === 'awake')) {
					greeted = true;
					if (entering && greeting) {
						greeting.reset().setLoop(THREEModule.LoopOnce, 1);
						greeting.clampWhenFinished = true;
						greeting.play();
						el.dataset.animation = 'Greeting';
					} else {
						switchToIdle();
					}
				}

				if (frozen) {
					el.dataset.animation = current.reducedMotion ? 'static' : 'paused';
					if (staticDrawn && !entering) return;
				} else {
					mixer.timeScale =
						current.pose === 'thinking' ? 0.65 : current.pose === 'speaking' ? 1.1 : 1;
					mixer.update(dt);
					if (greeted) {
						el.dataset.animation = greeting?.isRunning() ? 'Greeting' : 'Idle';
					}
				}

				renderer.render(scene, camera);
				staticDrawn = true;
				if (entering || (!frozen && current.phase === 'awake')) {
					raf = requestAnimationFrame(draw);
				}
			}

			function start(): void {
				staticDrawn = false;
				last = 0;
				if (!raf && !disposed && !failed && !document.hidden) {
					raf = requestAnimationFrame(draw);
				}
			}
			wake = start;

			const resize = () => {
				if (!el.clientWidth || !el.clientHeight) return;
				const aspect = el.clientWidth / el.clientHeight;
				const height = Math.max(1.35, 0.92 / aspect);
				camera.left = (-height * aspect) / 2;
				camera.right = (height * aspect) / 2;
				camera.top = height / 2;
				camera.bottom = -height / 2;
				camera.updateProjectionMatrix();
				renderer.setSize(el.clientWidth, el.clientHeight, false);
				start();
			};

			const observer = new ResizeObserver(resize);
			observer.observe(el);
			resize();

			const visibility = () => {
				if (document.hidden) {
					cancelAnimationFrame(raf);
					raf = 0;
					last = 0;
				} else {
					start();
				}
			};
			document.addEventListener('visibilitychange', visibility);

			cleanup = () => {
				wake = () => {};
				cancelAnimationFrame(raf);
				raf = 0;
				observer.disconnect();
				document.removeEventListener('visibilitychange', visibility);
				renderer.domElement.removeEventListener('webglcontextlost', contextLost);
				if (mixer && model) {
					mixer.removeEventListener('finished', switchToIdle);
					mixer.stopAllAction();
					mixer.uncacheRoot(model);
				}
				draco.dispose();
				releaseResources(THREEModule, scene);
				scene.environment = null;
				environment.dispose();
				renderer.dispose();
				renderer.domElement.remove();
			};

			void loader
				.loadAsync(staticAsset('/mascot/bot-ankh-amon.glb'))
				.then(async (gltf) => {
					if (disposed) {
						releaseResources(THREEModule, gltf.scene);
						return;
					}
					model = gltf.scene;
					model.visible = true;
					model.position.y = -0.5;
					scene.add(model);

					let triangles = 0;
					model.traverse((object) => {
						if (!(object instanceof THREEModule.Mesh)) return;
						const positionAttr = object.geometry.getAttribute('position');
						triangles += (object.geometry.index?.count ?? positionAttr?.count ?? 0) / 3;
						const mats = Array.isArray(object.material) ? object.material : [object.material];
						for (const material of mats) {
							material.clippingPlanes = [
								new THREEModule.Plane(new THREEModule.Vector3(0, 1, 0), 0.55)
							];
							if (material instanceof THREEModule.MeshStandardMaterial) {
								material.envMapIntensity = 0.75;
							}
						}
					});

					mixer = new THREEModule.AnimationMixer(model);
					const greetClip = THREEModule.AnimationClip.findByName(gltf.animations, 'Greeting');
					const idleClip = THREEModule.AnimationClip.findByName(gltf.animations, 'Idle');
					if (!greetClip || !idleClip) {
						throw new Error('Mascot animation clips are missing');
					}
					greeting = mixer.clipAction(greetClip);
					idle = mixer.clipAction(idleClip);
					mixer.addEventListener('finished', switchToIdle);

					await renderer.compileAsync(scene, camera);
					if (disposed) return;

					model.visible = false;
					renderer.render(scene, camera);
					loaded = true;
					el.dataset.model = 'bot-ankh-amon';
					el.dataset.triangles = String(Math.round(triangles));
					el.dataset.animation = 'ready';
					onReady();
					start();
				})
				.catch(fail);
		}

		void init();

		return () => {
			disposed = true;
			cleanup?.();
		};
	});
</script>

<div class="pharaoh-webgl" bind:this={host} aria-hidden="true"></div>
