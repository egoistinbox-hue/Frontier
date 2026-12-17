CXX      ?= g++
CXXFLAGS ?= -std=c++20 -O2 -Wall -Wextra -Wpedantic
BUILD    := build
BIN      := $(BUILD)/frontier_comms
OUT_DIR  ?= ../public/exhibits

HEADERS  := comms_math.hpp comms_mesh.hpp comms_wire_sim.hpp comms_glb.hpp \
            comms_parts.hpp comms_towers.hpp comms_dishes.hpp

.PHONY: all run clean

all: $(BIN)

$(BIN): comms_main.cpp $(HEADERS)
	@mkdir -p $(BUILD)
	$(CXX) $(CXXFLAGS) -o $@ comms_main.cpp

run: $(BIN)
	$(BIN) $(OUT_DIR)

clean:
	rm -rf $(BUILD)
