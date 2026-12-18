CXX      ?= g++
CXXFLAGS ?= -std=c++20 -O2 -Wall -Wextra -Wpedantic
BUILD    := build
BIN      := $(BUILD)/frontier_comms
BLDG_BIN := $(BUILD)/frontier_buildings
OUT_DIR  ?= ../public/exhibits
BLDG_DIR ?= ../public/buildings

HEADERS  := comms_math.hpp comms_mesh.hpp comms_wire_sim.hpp comms_glb.hpp \
            comms_parts.hpp comms_towers.hpp comms_dishes.hpp

BLDG_HDR := comms_math.hpp comms_mesh.hpp comms_glb.hpp \
            bldg_materials.hpp bldg_fracture.hpp bldg_physics.hpp \
            bldg_facades.hpp bldg_construction.hpp bldg_street_props.hpp bldg_generator.hpp bldg_roads.hpp bldg_cities.hpp

.PHONY: all run buildings run-all clean

all: $(BIN) $(BLDG_BIN)

$(BIN): comms_main.cpp $(HEADERS)
	@mkdir -p $(BUILD)
	$(CXX) $(CXXFLAGS) -o $@ comms_main.cpp

$(BLDG_BIN): bldg_main.cpp $(BLDG_HDR)
	@mkdir -p $(BUILD)
	$(CXX) $(CXXFLAGS) -o $@ bldg_main.cpp

run: $(BIN)
	$(BIN) $(OUT_DIR)

buildings: $(BLDG_BIN)
	$(BLDG_BIN) $(BLDG_DIR)

run-all: run buildings

clean:
	rm -rf $(BUILD)
