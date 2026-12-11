"""Export website expression frames with the robot's SDL renderer.

Run with the bmo-cloud directory on PYTHONPATH and pygame, PyYAML and
Pillow installed. The web build uses the resulting sprite directly.
"""
import argparse
from itertools import product
from pathlib import Path

import pygame
from PIL import Image

from bmo_face.display_config import load_face_config
from bmo_face.expressions import base_pose_for_state
from bmo_face.renderer import BMORenderer
from bmo_face.states import FaceState


def render_frames(config_path: Path, output: Path) -> None:
    config = load_face_config(config_path)
    width, height = config.display.width, config.display.height
    renderer = BMORenderer(config, headless=True)
    renderer.initialize()
    frames = [
        (FaceState.IDLE, {}),
        (FaceState.LISTENING, {}),
        (FaceState.THINKING, {}),
        (FaceState.SPEAKING, {"mouth_open": 0.26}),
        (FaceState.HAPPY, {}),
        (FaceState.SAD, {}),
        (FaceState.CONFUSED, {}),
        (FaceState.SLEEPY, {"sleep_closed_eyes": 1.0}),
        (FaceState.SURPRISED, {}),
        (FaceState.ANGRY, {}),
        (FaceState.LOVE, {}),
        (FaceState.ERROR, {}),
        (FaceState.OFFLINE, {}),
        (FaceState.IDLE, {"left_blink": 1.0, "right_blink": 1.0}),
        (FaceState.SPEAKING, {"mouth_open": 0.60}),
        (FaceState.SPEAKING, {"mouth_open": 0.13}),
    ]
    atlas = Image.new("RGBA", (width * 4, height * 4))
    bg = config.display.bg_rgb
    for (row, col), (state, changes) in zip(product(range(4), repeat=2), frames):
        pose = base_pose_for_state(state)
        for name, value in changes.items():
            setattr(pose, name, value)
        screen = renderer.render(pose, clock_sec=0.84)
        frame = Image.frombytes("RGB", (width, height), pygame.image.tostring(screen, "RGB"))
        rgba = frame.convert("RGBA")
        rgba.putalpha(frame.convert("RGB").point(
            [0 if value == channel else 255 for channel in bg for value in range(256)]
        ).convert("L").point(lambda value: 255 if value else 0))
        atlas.paste(rgba, (col * width, row * height))
    output.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(output, lossless=True, method=6)
    renderer.shutdown()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("config", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    render_frames(args.config, args.output)
