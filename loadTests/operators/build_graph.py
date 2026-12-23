# downloads the streets inside the box and saves them to a file
# run it one time (it needs internet): python build_graph.py
import sys
from pathlib import Path

import osmnx as ox

# lets us import loadTests/config.py
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import config

# where the map is saved
OUTPUT = Path(__file__).resolve().parent / "data" / "streets.graphml"


def main():
    # the box in the order osmnx wants: west, south, east, north
    bbox = (config.LNG_MIN, config.LAT_MIN, config.LNG_MAX, config.LAT_MAX)

    # get the streets a car can drive on
    print("Downloading streets from OpenStreetMap...")
    graph = ox.graph_from_bbox(bbox, network_type="drive")

    # remove dead ends, so you can drive from any point to any other point
    graph = ox.truncate.largest_component(graph, strongly=True)

    # save the map
    OUTPUT.parent.mkdir(exist_ok=True)
    ox.save_graphml(graph, OUTPUT)

    # print how big the map is
    km = sum(length for _, _, length in graph.edges(data="length")) / 1000
    print(f"Saved {OUTPUT}")
    print(f"{graph.number_of_nodes()} street points, "
          f"{graph.number_of_edges()} road segments, {km:.1f} km of road")


if __name__ == "__main__":
    main()
